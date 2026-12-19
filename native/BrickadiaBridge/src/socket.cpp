#include "socket.hpp"

#ifdef _WIN32

#include <algorithm>

#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <bcrypt.h>
#include <sddl.h>

namespace omegga_bridge
{
    namespace
    {
        // a client that never reads must not grow the server's memory without bound
        constexpr size_t MAX_PENDING_OUT = 64 * 1024 * 1024;
        constexpr size_t MAX_LINE = 16 * 1024 * 1024;
        constexpr DWORD PIPE_BUFFER = 64 * 1024;
        // the completion key of a wake-up from another thread; pipe I/O uses 0
        constexpr ULONG_PTR WAKE_KEY = 1;

        auto error_text(DWORD error) -> std::string
        {
            char* text = nullptr;
            auto n = FormatMessageA(FORMAT_MESSAGE_ALLOCATE_BUFFER | FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS, nullptr, error, 0,
                                    reinterpret_cast<char*>(&text), 0, nullptr);
            std::string out = n ? std::string{text, n} : std::string{"error"};
            if (text) LocalFree(text);
            while (!out.empty() && (out.back() == '\n' || out.back() == '\r' || out.back() == ' ')) out.pop_back();
            return out + " (" + std::to_string(error) + ")";
        }

        auto last_error() -> std::string
        {
            return error_text(GetLastError());
        }

        auto widen(const std::string& text) -> std::wstring
        {
            if (text.empty()) return {};
            int n = MultiByteToWideChar(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), nullptr, 0);
            std::wstring out(static_cast<size_t>(n), L'\0');
            MultiByteToWideChar(CP_UTF8, 0, text.data(), static_cast<int>(text.size()), out.data(), n);
            return out;
        }

        // A protected DACL allowing only this process's user and SYSTEM, with the user
        // as owner, so no other account can open the pipe: whoever connects can run
        // code in the server.
        auto owner_only_security() -> PSECURITY_DESCRIPTOR
        {
            HANDLE token{};
            if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &token)) return nullptr;
            DWORD size = 0;
            GetTokenInformation(token, TokenUser, nullptr, 0, &size);
            std::vector<uint8_t> user(size);
            bool ok = size && GetTokenInformation(token, TokenUser, user.data(), size, &size);
            CloseHandle(token);
            wchar_t* sid = nullptr;
            if (!ok || !ConvertSidToStringSidW(reinterpret_cast<TOKEN_USER*>(user.data())->User.Sid, &sid)) return nullptr;
            std::wstring sddl = L"O:" + std::wstring{sid} + L"D:P(A;;GA;;;SY)(A;;GA;;;" + std::wstring{sid} + L")";
            LocalFree(sid);
            PSECURITY_DESCRIPTOR descriptor = nullptr;
            if (!ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl.c_str(), SDDL_REVISION_1, &descriptor, nullptr)) return nullptr;
            return descriptor;
        }

        enum class OpKind
        {
            Connect,
            Read,
            Write,
        };
    } // namespace

    auto pipe_name(const std::string& address) -> std::string
    {
        BCRYPT_ALG_HANDLE algorithm{};
        if (!BCRYPT_SUCCESS(BCryptOpenAlgorithmProvider(&algorithm, BCRYPT_SHA256_ALGORITHM, nullptr, 0))) return {};
        BCRYPT_HASH_HANDLE hash{};
        UCHAR digest[32]{};
        bool ok = BCRYPT_SUCCESS(BCryptCreateHash(algorithm, &hash, nullptr, 0, nullptr, 0, 0)) &&
                  BCRYPT_SUCCESS(BCryptHashData(hash, reinterpret_cast<PUCHAR>(const_cast<char*>(address.data())), static_cast<ULONG>(address.size()), 0)) &&
                  BCRYPT_SUCCESS(BCryptFinishHash(hash, digest, sizeof(digest), 0));
        if (hash) BCryptDestroyHash(hash);
        BCryptCloseAlgorithmProvider(algorithm, 0);
        if (!ok) return {};
        static constexpr char hex[] = "0123456789abcdef";
        std::string name = R"(\\.\pipe\omegga-ue4ss-)";
        for (int i = 0; i < 8; ++i)
        {
            name += hex[digest[i] >> 4];
            name += hex[digest[i] & 0xf];
        }
        return name;
    }

    // One overlapped operation. Its OVERLAPPED comes back from the completion port,
    // and its buffers stay the kernel's until then.
    struct SocketServer::Op
    {
        OVERLAPPED overlapped{};
        OpKind kind{OpKind::Connect};
        uint32_t conn{};
        bool pending{false};
    };

    struct SocketServer::Client
    {
        Client(uint32_t id, HANDLE pipe) : id(id), pipe(pipe)
        {
            read.kind = OpKind::Read;
            read.conn = id;
            write.kind = OpKind::Write;
            write.conn = id;
        }

        uint32_t id;
        HANDLE pipe;
        std::string in;
        std::string out;
        // the bytes of the write in flight; `out` collects the next ones meanwhile
        std::string sending;
        Op read;
        Op write;
        bool closing{false};
        bool cancelled{false};
        char buffer[65536];
    };

    SocketServer::SocketServer(Log log) : m_log(std::move(log))
    {
    }

    SocketServer::~SocketServer()
    {
        stop();
    }

    // The first instance claims the name: FILE_FLAG_FIRST_PIPE_INSTANCE fails if any
    // other process already created a pipe called that. Later ones serve further
    // clients, each connection getting an instance of its own.
    auto SocketServer::new_instance(bool first) -> void*
    {
        SECURITY_ATTRIBUTES attributes{sizeof(attributes), m_security, FALSE};
        DWORD open = PIPE_ACCESS_DUPLEX | FILE_FLAG_OVERLAPPED | (first ? FILE_FLAG_FIRST_PIPE_INSTANCE : 0);
        DWORD mode = PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS;
        HANDLE pipe = CreateNamedPipeW(m_name.c_str(), open, mode, PIPE_UNLIMITED_INSTANCES, PIPE_BUFFER, PIPE_BUFFER, 0, &attributes);
        if (pipe == INVALID_HANDLE_VALUE) return nullptr;
        if (!CreateIoCompletionPort(pipe, m_port, 0, 0))
        {
            auto error = GetLastError();
            CloseHandle(pipe);
            SetLastError(error);
            return nullptr;
        }
        return pipe;
    }

    auto SocketServer::start(const std::string& path) -> bool
    {
        m_path = pipe_name(path);
        if (m_path.empty())
        {
            m_log("hashing the bridge address failed");
            return false;
        }
        m_name = widen(m_path);
        m_security = owner_only_security();
        if (!m_security)
        {
            m_log("pipe security descriptor: " + last_error());
            return false;
        }
        m_port = CreateIoCompletionPort(INVALID_HANDLE_VALUE, nullptr, 0, 1);
        if (m_port) m_listen = new_instance(true);
        if (!m_listen)
        {
            m_log("listen on " + m_path + ": " + last_error());
            if (m_port) CloseHandle(m_port);
            LocalFree(m_security);
            m_port = nullptr;
            m_security = nullptr;
            return false;
        }
        m_connect = std::make_unique<Op>();
        m_running = true;
        m_thread = std::thread([this] { run(); });
        return true;
    }

    auto SocketServer::stop() -> void
    {
        if (!m_running) return;
        {
            std::lock_guard lock{m_mutex};
            m_running = false;
        }
        wake();
        m_thread.join();
        // run() returns once no operation is in flight, so every handle can go
        if (m_listen) CloseHandle(m_listen);
        m_listen = nullptr;
        m_clients.clear();
        CloseHandle(m_port);
        LocalFree(m_security);
        m_port = nullptr;
        m_security = nullptr;
    }

    auto SocketServer::wake() -> void
    {
        PostQueuedCompletionStatus(m_port, 0, WAKE_KEY, nullptr);
    }

    auto SocketServer::send(uint32_t conn, std::string line) -> void
    {
        line.push_back('\n');
        {
            std::lock_guard lock{m_mutex};
            for (auto& [id, client] : m_clients)
            {
                if (conn != 0 && id != conn) continue;
                if (client->closing || client->out.size() + client->sending.size() + line.size() > MAX_PENDING_OUT) continue;
                client->out += line;
            }
        }
        wake();
    }

    auto SocketServer::take() -> std::vector<Inbound>
    {
        std::lock_guard lock{m_mutex};
        std::vector<Inbound> out;
        out.swap(m_inbox);
        return out;
    }

    // Waits for the next client on a fresh instance. One that connected between
    // CreateNamedPipe and ConnectNamedPipe is taken at once. The caller holds m_mutex
    // (as for every function below).
    auto SocketServer::listen_next() -> void
    {
        while (m_running)
        {
            if (!m_listen) m_listen = new_instance(false);
            if (!m_listen)
            {
                m_log("pipe instance: " + last_error());
                return;
            }
            *m_connect = Op{};
            if (ConnectNamedPipe(m_listen, &m_connect->overlapped) || GetLastError() == ERROR_IO_PENDING)
            {
                m_connect->pending = true;
                return;
            }
            if (GetLastError() != ERROR_PIPE_CONNECTED)
            {
                m_log("ConnectNamedPipe: " + last_error());
                CloseHandle(m_listen);
                m_listen = nullptr;
                return;
            }
            accept_client();
        }
    }

    auto SocketServer::accept_client() -> void
    {
        auto id = m_next_id++;
        auto client = std::make_unique<Client>(id, m_listen);
        m_listen = nullptr;
        auto& added = *client;
        m_clients.emplace(id, std::move(client));
        // every listener hears about it, so mods can announce their handlers
        m_inbox.push_back({id, "*", "{\"t\":\"connected\",\"conn\":" + std::to_string(id) + "}"});
        read_next(added);
    }

    auto SocketServer::read_next(Client& client) -> void
    {
        client.read.overlapped = {};
        if (ReadFile(client.pipe, client.buffer, sizeof(client.buffer), nullptr, &client.read.overlapped) || GetLastError() == ERROR_IO_PENDING)
        {
            client.read.pending = true;
        }
        else
        {
            client.closing = true;
        }
    }

    auto SocketServer::received(Client& client, uint32_t bytes) -> void
    {
        client.in.append(client.buffer, bytes);
        size_t start = 0;
        for (auto nl = client.in.find('\n'); nl != std::string::npos; nl = client.in.find('\n', start))
        {
            std::string_view line{client.in.data() + start, nl - start};
            start = nl + 1;
            auto tab = line.find('\t');
            if (tab == std::string_view::npos) continue;
            m_inbox.push_back({client.id, std::string{line.substr(0, tab)}, std::string{line.substr(tab + 1)}});
        }
        client.in.erase(0, start);
        if (client.in.size() > MAX_LINE)
        {
            client.closing = true;
            return;
        }
        read_next(client);
    }

    auto SocketServer::write_next(Client& client) -> void
    {
        if (client.closing || client.write.pending) return;
        if (client.sending.empty()) client.sending.swap(client.out);
        if (client.sending.empty()) return;
        client.write.overlapped = {};
        auto size = static_cast<DWORD>(std::min<size_t>(client.sending.size(), MAX_PENDING_OUT));
        if (WriteFile(client.pipe, client.sending.data(), size, nullptr, &client.write.overlapped) || GetLastError() == ERROR_IO_PENDING)
        {
            client.write.pending = true;
        }
        else
        {
            client.closing = true;
        }
    }

    auto SocketServer::complete(Op& op, uint32_t bytes, bool ok) -> void
    {
        op.pending = false;
        if (op.kind == OpKind::Connect)
        {
            if (ok && m_running)
            {
                accept_client();
            }
            else if (m_listen)
            {
                CloseHandle(m_listen);
                m_listen = nullptr;
            }
            listen_next();
            return;
        }
        auto it = m_clients.find(op.conn);
        if (it == m_clients.end()) return;
        auto& client = *it->second;
        // a failed read is the client going away (ERROR_BROKEN_PIPE), a failed
        // operation after a cancel is ERROR_OPERATION_ABORTED
        if (!ok)
        {
            client.closing = true;
            return;
        }
        if (op.kind == OpKind::Read)
        {
            if (!client.closing) received(client, bytes);
            return;
        }
        client.sending.erase(0, bytes);
        write_next(client);
    }

    // Drops the clients that went away or failed, once none of their operations is
    // still in flight.
    auto SocketServer::reap() -> void
    {
        for (auto it = m_clients.begin(); it != m_clients.end();)
        {
            auto& client = *it->second;
            if (!client.closing)
            {
                ++it;
                continue;
            }
            if (client.read.pending || client.write.pending)
            {
                // the cancelled operations still complete, with ERROR_OPERATION_ABORTED
                if (!client.cancelled) CancelIoEx(client.pipe, nullptr);
                client.cancelled = true;
                ++it;
                continue;
            }
            CloseHandle(client.pipe);
            m_inbox.push_back({it->first, "*", "{\"t\":\"disconnected\",\"conn\":" + std::to_string(it->first) + "}"});
            it = m_clients.erase(it);
        }
    }

    auto SocketServer::pending() const -> bool
    {
        if (m_connect->pending) return true;
        return std::any_of(m_clients.begin(), m_clients.end(), [](const auto& entry) { return entry.second->read.pending || entry.second->write.pending; });
    }

    auto SocketServer::run() -> void
    {
        {
            std::lock_guard lock{m_mutex};
            listen_next();
        }
        for (;;)
        {
            DWORD bytes = 0;
            ULONG_PTR key = 0;
            OVERLAPPED* overlapped = nullptr;
            BOOL ok = GetQueuedCompletionStatus(m_port, &bytes, &key, &overlapped, INFINITE);
            if (!ok && !overlapped)
            {
                m_log("GetQueuedCompletionStatus: " + last_error());
                return;
            }
            std::lock_guard lock{m_mutex};
            if (overlapped) complete(*CONTAINING_RECORD(overlapped, Op, overlapped), bytes, ok != FALSE);
            if (!m_running)
            {
                // shutting down: cancel everything once, then wait for each operation
                // to come back before the buffers it uses go away
                if (!m_cancelled)
                {
                    m_cancelled = true;
                    if (m_listen && m_connect->pending) CancelIoEx(m_listen, &m_connect->overlapped);
                    for (auto& [id, client] : m_clients) client->closing = true;
                }
                reap();
                if (!pending()) return;
                continue;
            }
            for (auto& [id, client] : m_clients) write_next(*client);
            reap();
        }
    }
} // namespace omegga_bridge

#else


#include <cerrno>
#include <cstring>

#include <fcntl.h>
#include <poll.h>
#include <sys/eventfd.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

namespace omegga_bridge
{
    namespace
    {
        // a client that never reads must not grow the server's memory without bound
        constexpr size_t MAX_PENDING_OUT = 64 * 1024 * 1024;
        constexpr size_t MAX_LINE = 16 * 1024 * 1024;

        auto errno_text() -> std::string
        {
            return std::strerror(errno);
        }

        auto set_nonblocking(int fd) -> void
        {
            fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK);
        }

        auto same_user(int fd) -> bool
        {
            ucred cred{};
            socklen_t len = sizeof(cred);
            return getsockopt(fd, SOL_SOCKET, SO_PEERCRED, &cred, &len) == 0 && cred.uid == getuid();
        }
    } // namespace

    SocketServer::SocketServer(Log log) : m_log(std::move(log))
    {
    }

    SocketServer::~SocketServer()
    {
        stop();
    }

    auto SocketServer::start(const std::string& path) -> bool
    {
        sockaddr_un addr{};
        addr.sun_family = AF_UNIX;
        // bound under a temporary name, made owner-only, then renamed into place,
        // so there is no moment where another user could connect to it
        auto tmp = path + ".tmp-" + std::to_string(getpid());
        if (tmp.size() >= sizeof(addr.sun_path))
        {
            m_log("socket path too long (" + std::to_string(tmp.size()) + " bytes, limit " +
                  std::to_string(sizeof(addr.sun_path) - 1) + "): " + tmp);
            return false;
        }
        std::memcpy(addr.sun_path, tmp.c_str(), tmp.size() + 1);

        m_listen = socket(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0);
        if (m_listen < 0)
        {
            m_log("socket: " + errno_text());
            return false;
        }
        unlink(tmp.c_str());
        if (bind(m_listen, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0 || chmod(tmp.c_str(), 0600) != 0 ||
            listen(m_listen, 8) != 0 || rename(tmp.c_str(), path.c_str()) != 0)
        {
            m_log("listen on " + path + ": " + errno_text());
            unlink(tmp.c_str());
            close(m_listen);
            m_listen = -1;
            return false;
        }
        set_nonblocking(m_listen);
        m_wake = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC);
        m_path = path;
        m_running = true;
        m_thread = std::thread([this] { run(); });
        return true;
    }

    auto SocketServer::stop() -> void
    {
        if (!m_running) return;
        {
            std::lock_guard lock{m_mutex};
            m_running = false;
        }
        wake();
        m_thread.join();
        for (auto& [id, client] : m_clients) close(client.fd);
        m_clients.clear();
        close(m_listen);
        close(m_wake);
        unlink(m_path.c_str());
    }

    auto SocketServer::wake() -> void
    {
        uint64_t one = 1;
        [[maybe_unused]] auto n = write(m_wake, &one, sizeof(one));
    }

    auto SocketServer::send(uint32_t conn, std::string line) -> void
    {
        line.push_back('\n');
        {
            std::lock_guard lock{m_mutex};
            for (auto& [id, client] : m_clients)
            {
                if (conn != 0 && id != conn) continue;
                if (client.out.size() + line.size() > MAX_PENDING_OUT) continue;
                client.out += line;
            }
        }
        wake();
    }

    auto SocketServer::take() -> std::vector<Inbound>
    {
        std::lock_guard lock{m_mutex};
        std::vector<Inbound> out;
        out.swap(m_inbox);
        return out;
    }

    // false when the client should be dropped
    auto SocketServer::read_client(uint32_t id, Client& client) -> bool
    {
        char buf[65536];
        for (;;)
        {
            auto n = recv(client.fd, buf, sizeof(buf), 0);
            if (n == 0) return false;
            if (n < 0) return errno == EAGAIN || errno == EWOULDBLOCK || errno == EINTR;
            client.in.append(buf, static_cast<size_t>(n));
            size_t start = 0;
            for (auto nl = client.in.find('\n'); nl != std::string::npos; nl = client.in.find('\n', start))
            {
                std::string_view line{client.in.data() + start, nl - start};
                start = nl + 1;
                auto tab = line.find('\t');
                if (tab == std::string_view::npos) continue;
                m_inbox.push_back({id, std::string{line.substr(0, tab)}, std::string{line.substr(tab + 1)}});
            }
            client.in.erase(0, start);
            if (client.in.size() > MAX_LINE) return false;
        }
    }

    auto SocketServer::run() -> void
    {
        std::vector<pollfd> fds;
        std::vector<uint32_t> ids;
        for (;;)
        {
            fds.clear();
            ids.clear();
            fds.push_back({m_wake, POLLIN, 0});
            fds.push_back({m_listen, POLLIN, 0});
            {
                std::lock_guard lock{m_mutex};
                if (!m_running) return;
                for (auto& [id, client] : m_clients)
                {
                    fds.push_back({client.fd, static_cast<short>(POLLIN | (client.out.empty() ? 0 : POLLOUT)), 0});
                    ids.push_back(id);
                }
            }
            if (poll(fds.data(), fds.size(), -1) < 0 && errno != EINTR)
            {
                m_log("poll: " + errno_text());
                return;
            }
            if (fds[0].revents & POLLIN)
            {
                uint64_t drained;
                [[maybe_unused]] auto n = read(m_wake, &drained, sizeof(drained));
            }
            if (fds[1].revents & POLLIN)
            {
                for (int fd; (fd = accept4(m_listen, nullptr, nullptr, SOCK_NONBLOCK | SOCK_CLOEXEC)) >= 0;)
                {
                    if (!same_user(fd))
                    {
                        close(fd);
                        continue;
                    }
                    std::lock_guard lock{m_mutex};
                    auto id = m_next_id++;
                    m_clients.emplace(id, Client{fd, {}, {}});
                    // every listener hears about it, so mods can announce their handlers
                    m_inbox.push_back({id, "*", "{\"t\":\"connected\",\"conn\":" + std::to_string(id) + "}"});
                }
            }
            std::lock_guard lock{m_mutex};
            for (size_t i = 0; i < ids.size(); ++i)
            {
                auto it = m_clients.find(ids[i]);
                if (it == m_clients.end()) continue;
                auto& client = it->second;
                auto revents = fds[i + 2].revents;
                bool keep = !(revents & (POLLERR | POLLNVAL));
                if (keep && (revents & (POLLIN | POLLHUP))) keep = read_client(it->first, client);
                if (keep && !client.out.empty() && (revents & POLLOUT))
                {
                    auto n = ::send(client.fd, client.out.data(), client.out.size(), MSG_NOSIGNAL);
                    if (n > 0) client.out.erase(0, static_cast<size_t>(n));
                    else if (n < 0 && errno != EAGAIN && errno != EWOULDBLOCK && errno != EINTR) keep = false;
                }
                if (!keep)
                {
                    close(client.fd);
                    m_inbox.push_back({it->first, "*", "{\"t\":\"disconnected\",\"conn\":" + std::to_string(it->first) + "}"});
                    m_clients.erase(it);
                }
            }
        }
    }
} // namespace omegga_bridge

#endif
