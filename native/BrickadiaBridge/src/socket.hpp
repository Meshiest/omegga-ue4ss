#pragma once
// The omegga transport: a Unix socket the omegga plugin connects to (a named pipe
// on Windows), carrying one message per line. Lines from a client are
// "<target>\t<payload>" and go to the Lua listener registered under <target>;
// lines from Lua go out as they are, to one client or to all of them.
//
// Sockets are read and written on a thread of their own, so a slow client never
// blocks the game; listeners are called from dispatch(), which the mod runs on
// the game thread every engine tick.
#include <cstdint>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

namespace omegga_bridge
{
    struct Inbound
    {
        uint32_t conn;
        std::string target;
        std::string payload;
    };

#ifdef _WIN32
    /**
     * The pipe a bridge address names: \\.\pipe\omegga-ue4ss- and the first 16
     * lowercase hex digits of the sha256 of the address's UTF-8 bytes. The plugin
     * derives the same name from the same OMEGGA_UE4SS_SOCKET value.
     */
    auto pipe_name(const std::string& address) -> std::string;
#endif

    class SocketServer
    {
      public:
        using Log = std::function<void(const std::string&)>;

        explicit SocketServer(Log log);
        ~SocketServer();

        /**
         * Listen at `path`, replacing a stale socket from an earlier run. The
         * socket is created owner-only (0600) and clients must run as the same
         * user, since whoever can connect can run code in the server.
         *
         * On Windows `path` only names the pipe (pipe_name). Its security
         * descriptor lets only this user and SYSTEM open it, remote clients are
         * rejected, and the first instance fails if another process already
         * holds the name.
         */
        auto start(const std::string& path) -> bool;
        auto stop() -> void;

        /** Where clients connect: the socket path, or the pipe name on Windows. */
        auto address() const -> const std::string&
        {
            return m_path;
        }

        /** Queue a line for one client, or for every client when `conn` is 0. */
        auto send(uint32_t conn, std::string line) -> void;

        /** Messages received since the last call, oldest first. */
        auto take() -> std::vector<Inbound>;

      private:
#ifdef _WIN32
        struct Op;
        struct Client;

        auto run() -> void;
        auto wake() -> void;
        auto new_instance(bool first) -> void*;
        auto listen_next() -> void;
        auto accept_client() -> void;
        auto read_next(Client& client) -> void;
        auto received(Client& client, uint32_t bytes) -> void;
        auto write_next(Client& client) -> void;
        auto complete(Op& op, uint32_t bytes, bool ok) -> void;
        auto reap() -> void;
        auto pending() const -> bool;

        Log m_log;
        std::string m_path;
        std::wstring m_name;
        void* m_port{};
        void* m_security{};
        // the instance waiting for the next client
        void* m_listen{};
        std::unique_ptr<Op> m_connect;
        bool m_running{false};
        bool m_cancelled{false};
        std::thread m_thread;

        std::mutex m_mutex;
        std::unordered_map<uint32_t, std::unique_ptr<Client>> m_clients;
        std::vector<Inbound> m_inbox;
        uint32_t m_next_id{1};
#else
        struct Client
        {
            int fd;
            std::string in;
            std::string out;
        };

        auto run() -> void;
        auto wake() -> void;
        auto read_client(uint32_t id, Client& client) -> bool;

        Log m_log;
        std::string m_path;
        int m_listen{-1};
        int m_wake{-1};
        bool m_running{false};
        std::thread m_thread;

        std::mutex m_mutex;
        std::unordered_map<uint32_t, Client> m_clients;
        std::vector<Inbound> m_inbox;
        uint32_t m_next_id{1};
#endif
    };
} // namespace omegga_bridge
