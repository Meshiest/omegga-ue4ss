// Example omegga plugin (unsafe format) whose UE4SS mod, mods/LuauNatives,
// exposes natives to the game's own Luau as ue4ss-luau-natives:<name>, and whose
// Brickadia mod, game/ue4ss_natives_demo, calls them from a /ue4ss chat command.
// See README.md.
module.exports = class LuauNatives {
  constructor(omegga) {
    this.omegga = omegga;
  }

  async init() {
    return { registeredCommands: [] };
  }

  async stop() {}
};
