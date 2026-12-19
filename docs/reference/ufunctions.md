# UFunction reference (generated)

UFunctions of the classes these docs use, from a UE4SS object dump of the EA4 build (after the
bot AI update). Regenerate with:

```sh
npm run dumpq -- data/UE4SS/UE4SS_ObjectDump.txt '^(BCSLibrary|BRChatCommandWorldSubsystem|BRGameModeBase|BRGameStateBase|BRLuau[A-Za-z]+Library|BRPermissionsManager|BRPlayerController|BRPlayerState)$'
```

Format: `Function(Param: Type @offset, ...)`. `Struct<X>` with no reflected fields (BrickHandle,
BRLuauBuilder, BRLuauPortRef, WireValue, BRLuauTransaction, BrickPersistentHandle,
BREntityPersistentHandle, BCSComponentHandle, and WireString, which EA4 uses for most text)
must go through `BR.raw.call`; see
[brickadia-internals.md](../brickadia-internals.md). Functions with only reflected types can
be called directly from UE4SS Lua (`obj:Function(...)`). Delegate signatures and client RPCs
are omitted.

## BCSLibrary

- `ApplyChangelist(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, ComponentType: Object<BCSComponentTypeBase> @10, Changelist: Struct<BRPropertyChangelist> @18)`
- `AttachComponent(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, ComponentType: Object<BCSComponentTypeBase> @10, Changelist: Struct<BRPropertyChangelist> @18, bCheckQuota: Bool @28, ReturnValue: Enum<EBCSAttachResult> @29)`
- `DetachComponent(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, ComponentType: Object<BCSComponentTypeBase> @10, ReturnValue: Enum<EBCSDetachResult> @18)`
- `GetAllComponentTypes(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, OutComponentTypes: Array @10)`
- `GetAllRegisteredComponentTypes(WorldContextObject: Object<Object> @0, OutComponentTypes: Array @8, bIncludeTombstones: Bool @18)`
- `GetBrickWorld(BrickHandle: Struct<BrickHandle> @0, ReturnValue: Object<World> @8)`
- `GetComponentType(WorldContextObject: Object<Object> @0, ComponentTypeClass: Class @8, ReturnValue: Object<BCSComponentTypeBase> @10)`
- `GetComponentTypeByName(WorldContextObject: Object<Object> @0, Name: Name @8, ReturnValue: Object<BCSComponentTypeBase> @10)`
- `GetComponentTypeDerivedFrom(WorldContextObject: Object<Object> @0, ComponentTypeClass: Class @8, ReturnValue: Object<BCSComponentTypeBase> @10)`
- `GetNumRegisteredComponentClasses(WorldContextObject: Object<Object> @0, ReturnValue: Int @8)`
- `HasAnyComponents(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, ReturnValue: Bool @10)`
- `HasComponent(WorldContextObject: Object<Object> @0, BrickHandle: Struct<BrickHandle> @8, ComponentType: Object<BCSComponentTypeBase> @10, ReturnValue: Bool @18)`

## BRChatCommandWorldSubsystem

- `CallChatCommand(Caller: Object<BRPlayerController> @0, Command: Name @8, ArgsString: Str @10)`
- `CallChatCommandWithArgs(Context: Struct<BRChatCommandContext> @0, Command: Name @10, Args: Array @18)`
- `ChatCommandExists(Command: Name @0, ReturnValue: Bool @8)`
- `CheckArgumentTypes(Arguments: Array @0, ArgTypesOut: Array @10)`
- `GetChatCommandList(Array: Array @0)`
- `GetChatCommandMetaDataForAllOverloads(Command: Name @0, Array: Array @8)`
- `GetCommandFormatHelpStrings(Command: Name @0, HelpStrings: Array @8)`
- `GetNumOverloadsForCommand(Command: Name @0, ReturnValue: Int @8)`
- `IsChatCommandCallableForAllOverloads(Command: Name @0, Controller: Object<BRPlayerController> @8, Array: Array @10)`
- `ShowHelpStringsForCommand(Command: Name @0, Context: Struct<BRChatCommandContext> @8, bAdvanced: Bool @18)`
- `SplitArguments(Source: Str @0, ArgumentsOut: Array @10)`

## BRGameModeBase

- `AnchorPlayerToTeam(State: Object<BRPlayerState> @0, bAnchored: Bool @8)`
- `FinishRoundWithDraw()`
- `GetCurrentRound(ReturnValue: Int @0)`
- `GetMembersOrderedByLeaderboardValue(ValueName: Struct<WireString> @0, ReturnValue: Array @10)`
- `GetSessionIsRunning(ReturnValue: Bool @0)`
- `GetTeamsOrderedByLeaderboardValue(ValueName: Struct<WireString> @0, bIncludeUnaffiliated: Bool @10, ReturnValue: Array @18)`
- `HandlePlayerReachCheckPoint(TriggeredBy: Object<BRPlayerState> @0, BrickHandle: Struct<BrickHandle> @8)`
- `HandlePlayerReachGoalPoint(TriggeredBy: Object<BRPlayerState> @0, BrickHandle: Struct<BrickHandle> @8)`
- `IsCurrentRoundForcedFinal(ReturnValue: Bool @0)`
- `IsPlayerAnchoredToTeam(State: Object<BRPlayerState> @0, ReturnValue: Bool @8)`
- `MarkCurrentRoundAsFinal()`
- `NewRound(Round: Int @0, bImmediate: Bool @4, TriggeredBy: Object<BRPlayerState> @8)`
- `NextRound(bImmediate: Bool @0)`
- `PlaySound2D(Sound: Object<SoundBase> @0, VolumeMultiplier: Float @8, PitchMultiplier: Float @C, StartTime: Float @10, ConcurrencySettings: Object<SoundConcurrency> @18)`
- `PushChatMessage(Message: Str @0)`
- `PushStatusMessage(Message: Str @0, bFlashIfUnchanged: Bool @10)`
- `ResetGameMode(TriggeredBy: Object<BRPlayerState> @0)`
- `ShouldShowDeathNotification(VictimTeam: Object<BRGameModeTeam> @0, ReturnValue: Bool @8)`
- `WinPlayer(PlayerObject: Interface @0)`
- `WinPlayers(PlayerObjects: Array @0)`
- `WinPlayersAndTeams(PlayerObjects: Array @0, TeamObjects: Array @10)`
- `WinTeam(TeamObject: Interface @0)`
- `WinTeams(TeamObjects: Array @0)`

## BRGameStateBase

- `Ban(BannedId: Struct<BRGuid> @0, Expiry: Struct<DateTime> @10, BannerId: Struct<BRGuid> @18, Reason: Str @28)`
- `CheckBans()`
- `FindClient(Name: Str @0, ReturnValue: Object<BRPlayerController> @10)`
- `FindClientByUserId(ID: Struct<BRGuid> @0, ReturnValue: Object<BRPlayerController> @10)`
- `FindClientState(Name: Str @0, ReturnValue: Object<BRPlayerState> @10)`
- `FindClientStateByUserId(ID: Struct<BRGuid> @0, ReturnValue: Object<BRPlayerState> @10)`
- `FindUserId(Name: Str @0, OutId: Struct<BRGuid> @10, ReturnValue: Bool @20)`
- `GetAllKnownPlayerGuids(InArray: Array @0, ReturnValue: Int @10)`
- `GetAllTeams(ReturnValue: Array @0)`
- `GetBan(ID: Struct<BRGuid> @0, ReturnValue: Struct<Ban> @10)`
- `GetBanList(ReturnValue: Map @0)`
- `GetBrickOwnerData(Index: Int @0, ReturnValue: Struct<BrickOwnerData> @8)`
- `GetBrickOwnerTableSize(ReturnValue: Int @0)`
- `GetBuilderTeam(ReturnValue: Object<BRGameModeTeam> @0)`
- `GetCurrentInviteCode(ReturnValue: Str @0)`
- `GetCustomTeams(ReturnValue: Array @0)`
- `GetDefaultBrickOwnerData(ReturnValue: Struct<BrickOwnerData> @0)`
- `GetLastKnownCustomRoles(ID: Struct<BRGuid> @0, ReturnValue: Array @10)`
- `GetLastKnownDisplayName(ID: Struct<BRGuid> @0, ReturnValue: Str @10)`
- `GetLastKnownHadRole(ID: Struct<BRGuid> @0, RoleId: Str @10, ReturnValue: Bool @20)`
- `GetLastKnownHasPermission(ID: Struct<BRGuid> @0, Permission: Struct<GameplayTag> @10, ReturnValue: Bool @18)`
- `GetLastKnownHighestRole(ID: Struct<BRGuid> @0, ReturnValue: Object<BRPermissionsRole> @10)`
- `GetLastKnownName(ID: Struct<BRGuid> @0, ReturnValue: Str @10)`
- `GetLastKnownNameColor(ID: Struct<BRGuid> @0, ReturnValue: Struct<Color> @10)`
- `GetLastKnownRoles(ID: Struct<BRGuid> @0, ReturnValue: Array @10)`
- `GetLastKnownUserName(ID: Struct<BRGuid> @0, ReturnValue: Str @10)`
- `GetNumTeams(ReturnValue: Int @0)`
- `GetRuleAffectedPlayerStates(ReturnValue: Array @0)`
- `GetTeam(TeamId: Int @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetTeamId(Team: Object<BRGameModeTeam> @0, ReturnValue: Int @8)`
- `GetUnaffiliatedTeam(ReturnValue: Object<BRGameModeTeam> @0)`
- `HandleGeneralServerSettingsChanged(SettingsObject: Object<BRGameSettingsBase> @0)`
- `HandleRolesUpdated()`
- `IdBrickOwner_NotPresent(OwnerGuid: Struct<BRGuid> @0, ReturnValue: Int @10)`
- `IdOrRegisterBrickOwner(BrickOwner: Object<BRPlayerController> @0, ReturnValue: Int @8)`
- `IdOrRegisterBrickOwner_NotPresent(BrickOwnerData: Struct<BrickOwnerData> @0, ReturnValue: Int @38)`
- `IsBanned(ID: Struct<BRGuid> @0, ReturnValue: Bool @10)`
- `LoadPlayerData(Target: Object<BRPlayerState> @0)`
- `LoadSavedPlayerDataMapFromJSON()`
- `MulticastPlaySound2D(Sound: Object<SoundBase> @0, VolumeMultiplier: Float @8, PitchMultiplier: Float @C, StartTime: Float @10, ConcurrencySettings: Object<SoundConcurrency> @18)`
- `MulticastPlaySoundAtLocation(Sound: Object<SoundBase> @0, Location: Struct<Vector> @8, Rotation: Struct<Rotator> @20, VolumeMultiplier: Float @38, PitchMultiplier: Float @3C, StartTime: Float @40, AttenuationSettings: Object<SoundAttenuation> @48, ConcurrencySettings: Object<SoundConcurrency> @50, OwningActor: Object<Actor> @58)`
- `MulticastPlaySoundAttached(Sound: Object<SoundBase> @0, AttachToComponent: Object<SceneComponent> @8, Location: Struct<Vector> @10, Rotation: Struct<Rotator> @28, VolumeMultiplier: Float @40, PitchMultiplier: Float @44, StartTime: Float @48, AttenuationSettings: Object<SoundAttenuation> @50, ConcurrencySettings: Object<SoundConcurrency> @58, OwningActor: Object<Actor> @60)`
- `MulticastPlaySoundAttached2(Sound: Object<SoundBase> @0, AttachToComponent: Object<SceneComponent> @8, Location: Struct<Vector> @10, Rotation: Struct<Rotator> @28, VolumeMultiplier: Float @40, PitchMultiplier: Float @44, StartTime: Float @48, AttenuationSettings: Struct<SoundAttenuationSettings> @50, ConcurrencySettings: Struct<SoundConcurrencySettings> @2E0, OwningActor: Object<Actor> @308)`
- `MulticastPushChatMessage(ChatMessage: Str @0, SenderId: Struct<BRGuid> @10)`
- `MulticastPushChatMessageText(ChatMessage: Text @0, SenderId: Struct<BRGuid> @10)`
- `MulticastSetNameTyping(Name: Str @0, bIsTyping: Bool @10)`
- `MulticastSpawnExplosion(ExplosionClass: Class @0, Location: Struct<Vector> @8, Normal: Struct<Vector> @20, Scale: Struct<Vector> @38, DamageMultiplier: Float @50, SourceBrick: Struct<BrickHandle> @54)`
- `MulticastUpdatePlayerList()`
- `OnRep_ReplicatedPublicInviteCode()`
- `OnRep_Teams()`
- `RequestNewInviteCode()`
- `SavePlayerData(Target: Object<BRPlayerState> @0)`
- `SaveSavedPlayerDataMapToJSON()`
- `SetHasRoleOffline(ID: Struct<BRGuid> @0, RoleId: Str @10, bGrant: Bool @20, ReturnValue: Bool @21)`
- `ShouldRulesAffectPlayer(PlayerState: Object<BRPlayerState> @0, ReturnValue: Bool @8)`
- `Unban(ID: Struct<BRGuid> @0)`
- `UpdateReplicatedServerData(InviteCode: Str @0)`
- `UpdateReplicatedUserData()`

## BRLuauAssetLibrary

- `GetAssetName(Self: Object<Object> @0, ReturnValue: Struct<WireString> @8)`
- `GetHalfSize(Self: Object<BrickType> @0, ReturnValue: Struct<IntVector> @8)`
- `GetTypeAsset(Self: Object<BrickType> @0, ReturnValue: Object<BrickAsset> @8)`

## BRLuauBotAILibrary

- `AimAtCharacter(Self: Object<BRBotAI> @0, Target: Object<BRCharacter> @8)`
- `AimAtPoint(Self: Object<BRBotAI> @0, Point: Struct<Vector> @8)`
- `CanSee(Self: Object<BRBotAI> @0, Point: Struct<Vector> @8, ReturnValue: Bool @20)`
- `ClearAim(Self: Object<BRBotAI> @0)`
- `ClearHeadLook(Self: Object<BRBotAI> @0)`
- `ClearItemInputs(Self: Object<BRBotAI> @0)`
- `GetAimOffset(Self: Object<BRBotAI> @0, ReturnValue: Struct<Rotator> @8)`
- `GetAimTurnRate(Self: Object<BRBotAI> @0, ReturnValue: Float @8)`
- `GetCanJump(Self: Object<BRBotAI> @0, ReturnValue: Bool @8)`
- `GetCharacter(Self: Object<BRBotAI> @0, ReturnValue: Object<BRCharacter> @8)`
- `GetCrouched(Self: Object<BRBotAI> @0, ReturnValue: Bool @8)`
- `GetFocus(Self: Object<BRBotAI> @0, ReturnValue: Object<BRCharacter> @8)`
- `GetIsAimingAtTarget(Self: Object<BRBotAI> @0, ReturnValue: Bool @8)`
- `GetMoveId(Self: Object<BRBotAI> @0, ReturnValue: Int64 @8)`
- `GetMoveStatus(Self: Object<BRBotAI> @0, ReturnValue: Enum<EBRBotMoveStatus> @8)`
- `GetRunSpeed(Self: Object<BRBotAI> @0, ReturnValue: Float @8)`
- `GetSpawner(Self: Object<BRBotAI> @0, OutSpawner: Struct<BCSComponentHandle> @8, ReturnValue: Bool @10)`
- `GetSpawnerGoal(Self: Object<BRBotAI> @0, OutPosition: Struct<Vector> @8, ReturnValue: Bool @20)`
- `GetThinkInterval(Self: Object<BRBotAI> @0, ReturnValue: Float @8)`
- `GetType(Self: Object<BRBotAI> @0, ReturnValue: Class @8)`
- `GetWaypoints(Self: Object<BRBotAI> @0, ReturnValue: Array @8)`
- `GetWeapon(Self: Object<BRBotAI> @0, ReturnValue: Object<BRWeaponBase> @8)`
- `Interact(Self: Object<BRBotAI> @0, ReturnValue: Bool @8)`
- `Jump(Self: Object<BRBotAI> @0)`
- `LookAt(Self: Object<BRBotAI> @0, Target: Object<BRCharacter> @8)`
- `MoveInDirection(Self: Object<BRBotAI> @0, Direction: Struct<Vector> @8)`
- `MoveTo(Self: Object<BRBotAI> @0, Destination: Struct<Vector> @8, Options: Struct<BRBotMoveOptions> @20, ReturnValue: Int64 @30)`
- `MoveToCharacter(Self: Object<BRBotAI> @0, Target: Object<BRCharacter> @8, Options: Struct<BRBotMoveOptions> @10, ReturnValue: Int64 @20)`
- `MoveToRandom(Self: Object<BRBotAI> @0, Origin: Struct<Vector> @8, MinRadius: Float @20, MaxRadius: Float @24, Options: Struct<BRBotMoveOptions> @28, ReturnValue: Int64 @38)`
- `OwnSubscription(Self: Object<BRBotAI> @0, Subscription: Struct<BRHookSubscription> @8, World: Object<World> @10, ReturnValue: Struct<BRHookSubscription> @18)`
- `SetAimOffset(Self: Object<BRBotAI> @0, Offset: Struct<Rotator> @8)`
- `SetAimRotation(Self: Object<BRBotAI> @0, Rotation: Struct<Rotator> @8)`
- `SetAimTurnRate(Self: Object<BRBotAI> @0, DegreesPerSecond: Float @8)`
- `SetCanJump(Self: Object<BRBotAI> @0, bCanJump: Bool @8)`
- `SetCrouched(Self: Object<BRBotAI> @0, bCrouched: Bool @8)`
- `SetFocus(Self: Object<BRBotAI> @0, Target: Object<BRCharacter> @8)`
- `SetHeadYaw(Self: Object<BRBotAI> @0, Degrees: Float @8)`
- `SetItemInput(Self: Object<BRBotAI> @0, Input: Enum<EBRWeaponInputKeys> @8, bPressed: Bool @9)`
- `SetRunSpeed(Self: Object<BRBotAI> @0, Speed: Float @8)`
- `SetThinkInterval(Self: Object<BRBotAI> @0, Seconds: Float @8)`
- `SetWeapon(Self: Object<BRBotAI> @0, ItemType: Class @8, ReturnValue: Object<BRWeaponBase> @10)`
- `StopInteract(Self: Object<BRBotAI> @0)`
- `StopMove(Self: Object<BRBotAI> @0)`

## BRLuauBrickLibrary

- `ConnectJoint(Self: Struct<BrickHandle> @0, Target: Object<Actor> @8, Attach: Struct<Transform> @10, World: Object<World> @70, ReturnValue: Bool @78)`
- `DeleteBrick(Self: Struct<BrickHandle> @0)`
- `DisconnectJoint(Self: Struct<BrickHandle> @0, World: Object<World> @8, ReturnValue: Bool @10)`
- `GetAsset(Self: Struct<BrickHandle> @0, ReturnValue: Object<BrickAsset> @8)`
- `GetCollisionChannels(Self: Struct<BrickHandle> @0, ReturnValue: Enum<EBrickCollisionChannels> @8)`
- `GetColor(Self: Struct<BrickHandle> @0, ReturnValue: Struct<Color> @8)`
- `GetComponents(Self: Struct<BrickHandle> @0, World: Object<World> @8, ReturnValue: Array @10)`
- `GetGrid(Self: Struct<BrickHandle> @0, ReturnValue: Object<BrickGridActor> @8)`
- `GetId(Self: Struct<BrickHandle> @0, ReturnValue: Struct<BrickPersistentHandle> @8)`
- `GetIdBrick(Self: Struct<BrickPersistentHandle> @0, OutBrick: Struct<BrickHandle> @4, ReturnValue: Bool @C)`
- `GetJointTarget(Self: Struct<BrickHandle> @0, World: Object<World> @8, ReturnValue: Object<Actor> @10)`
- `GetJointTransform(Self: Struct<BrickHandle> @0, OutTransform: Struct<Transform> @8, World: Object<World> @68, ReturnValue: Bool @70)`
- `GetMaterial(Self: Struct<BrickHandle> @0, ReturnValue: Enum<EBrickMaterial> @8)`
- `GetMaterialAlpha(Self: Struct<BrickHandle> @0, ReturnValue: Byte @8)`
- `GetOrientation(Self: Struct<BrickHandle> @0, ReturnValue: Enum<EBrickOrientation> @8)`
- `GetOriginalOwnerId(Self: Struct<BrickHandle> @0, ReturnValue: Int @8)`
- `GetOwnerId(Self: Struct<BrickHandle> @0, ReturnValue: Int @8)`
- `GetPosition(Self: Struct<BrickHandle> @0, ReturnValue: Struct<IntVector> @8)`
- `GetType(Self: Struct<BrickHandle> @0, ReturnValue: Object<BrickType> @8)`
- `IsDead(Self: Struct<BrickHandle> @0, ReturnValue: Bool @8)`
- `IsIdValid(Self: Struct<BrickPersistentHandle> @0, ReturnValue: Bool @4)`
- `IsIndestructible(Self: Struct<BrickHandle> @0, ReturnValue: Bool @8)`
- `IsValid(Self: Struct<BrickHandle> @0, ReturnValue: Bool @8)`
- `IsVisible(Self: Struct<BrickHandle> @0, ReturnValue: Bool @8)`
- `SetCollisionChannels(Self: Struct<BrickHandle> @0, NewChannels: Enum<EBrickCollisionChannels> @8, World: Object<World> @10)`
- `SetColor(Self: Struct<BrickHandle> @0, NewColor: Struct<Color> @8, World: Object<World> @10)`
- `SetIndestructible(Self: Struct<BrickHandle> @0, bNewIndestructible: Bool @8, World: Object<World> @10)`
- `SetMaterial(Self: Struct<BrickHandle> @0, NewMaterial: Enum<EBrickMaterial> @8, World: Object<World> @10)`
- `SetMaterialAlpha(Self: Struct<BrickHandle> @0, NewMaterialAlpha: Int @8, World: Object<World> @10)`
- `SetOriginalOwnerId(Self: Struct<BrickHandle> @0, NewOriginalOwnerId: Int @8, World: Object<World> @10)`
- `SetOwnerId(Self: Struct<BrickHandle> @0, NewOwnerId: Int @8, World: Object<World> @10)`
- `SetVisible(Self: Struct<BrickHandle> @0, bNewVisible: Bool @8, World: Object<World> @10)`
- `TryMove(Self: Struct<BrickHandle> @0, NewPosition: Struct<IntVector> @8, ReturnValue: Bool @14)`
- `TryMoveAndReorient(Self: Struct<BrickHandle> @0, NewPosition: Struct<IntVector> @8, NewOrientation: Enum<EBrickOrientation> @14, ReturnValue: Bool @15)`
- `TryReorient(Self: Struct<BrickHandle> @0, NewOrientation: Enum<EBrickOrientation> @8, ReturnValue: Bool @9)`
- `TryResize(Self: Struct<BrickHandle> @0, NewSize: Struct<IntVector> @8, NewPosition: Struct<IntVector> @14, ReturnValue: Bool @20)`

## BRLuauBuilderLibrary

- `FromBrick(Brick: Struct<BrickHandle> @0, ReturnValue: Struct<BRLuauBuilder> @8)`
- `GetAsset(Self: Struct<BRLuauBuilder> @0, ReturnValue: Object<BrickAsset> @38)`
- `GetCollision(Self: Struct<BRLuauBuilder> @0, ReturnValue: Enum<EBrickCollisionChannels> @38)`
- `GetColor(Self: Struct<BRLuauBuilder> @0, ReturnValue: Struct<Color> @38)`
- `GetGrid(Self: Struct<BRLuauBuilder> @0, ReturnValue: Object<BrickGridActor> @38)`
- `GetIndestructible(Self: Struct<BRLuauBuilder> @0, ReturnValue: Bool @38)`
- `GetMaterial(Self: Struct<BRLuauBuilder> @0, ReturnValue: Enum<EBrickMaterial> @38)`
- `GetMaterialAlpha(Self: Struct<BRLuauBuilder> @0, ReturnValue: Int @38)`
- `GetOwnerId(Self: Struct<BRLuauBuilder> @0, ReturnValue: Int @38)`
- `GetSize(Self: Struct<BRLuauBuilder> @0, OutSize: Struct<IntVector> @38, ReturnValue: Bool @44)`
- `GetType(Self: Struct<BRLuauBuilder> @0, ReturnValue: Object<BrickType> @38)`
- `GetVisible(Self: Struct<BRLuauBuilder> @0, ReturnValue: Bool @38)`
- `Place(Self: Struct<BRLuauBuilder> @0, Position: Struct<IntVector> @38, Orientation: Enum<EBrickOrientation> @44, OutBrick: Struct<BrickHandle> @48, World: Object<World> @50, ReturnValue: Bool @58)`
- `SetAsset(Self: Struct<BRLuauBuilder> @0, NewAsset: Object<BrickAsset> @38)`
- `SetCollision(Self: Struct<BRLuauBuilder> @0, NewChannels: Enum<EBrickCollisionChannels> @38)`
- `SetColor(Self: Struct<BRLuauBuilder> @0, NewColor: Struct<Color> @38)`
- `SetGrid(Self: Struct<BRLuauBuilder> @0, NewGrid: Object<BrickGridActor> @38)`
- `SetIndestructible(Self: Struct<BRLuauBuilder> @0, bNewIndestructible: Bool @38)`
- `SetMaterial(Self: Struct<BRLuauBuilder> @0, NewMaterial: Enum<EBrickMaterial> @38, World: Object<World> @40)`
- `SetMaterialAlpha(Self: Struct<BRLuauBuilder> @0, NewMaterialAlpha: Int @38)`
- `SetOwnerId(Self: Struct<BRLuauBuilder> @0, NewOwnerId: Int @38, World: Object<World> @40)`
- `SetSize(Self: Struct<BRLuauBuilder> @0, NewSize: Struct<IntVector> @38)`
- `SetVisible(Self: Struct<BRLuauBuilder> @0, bNewVisible: Bool @38)`

## BRLuauComponentLibrary

- `Attach(Self: Object<BCSComponentTypeBase> @0, Brick: Struct<BrickHandle> @8, OutComponent: Struct<BCSComponentHandle> @10, World: Object<World> @18, ReturnValue: Bool @20)`
- `Connect(Self: Struct<BCSComponentHandle> @0, Output: Struct<BRLuauPortRef> @8, Target: Struct<BCSComponentHandle> @10, Input: Struct<BRLuauPortRef> @18, World: Object<World> @20, ReturnValue: Bool @28)`
- `Detach(Self: Struct<BCSComponentHandle> @0, World: Object<World> @8, ReturnValue: Bool @10)`
- `Disconnect(Self: Struct<BCSComponentHandle> @0, Output: Struct<BRLuauPortRef> @8, Target: Struct<BCSComponentHandle> @10, Input: Struct<BRLuauPortRef> @18, World: Object<World> @20, ReturnValue: Bool @28)`
- `Get(Self: Object<BCSComponentTypeBase> @0, Brick: Struct<BrickHandle> @8, OutComponent: Struct<BCSComponentHandle> @10, ReturnValue: Bool @18)`
- `GetBrick(Self: Struct<BCSComponentHandle> @0, ReturnValue: Struct<BrickHandle> @8)`
- `GetInputWires(Self: Struct<BCSComponentHandle> @0, World: Object<World> @8, ReturnValue: Array @10)`
- `GetOutputWires(Self: Struct<BCSComponentHandle> @0, World: Object<World> @8, ReturnValue: Array @10)`
- `GetPortName(Self: Struct<BRLuauPortRef> @0, ReturnValue: Struct<WireString> @8)`
- `GetType(Self: Struct<BCSComponentHandle> @0, ReturnValue: Object<BCSComponentTypeBase> @8)`
- `IsAlive(Self: Struct<BCSComponentHandle> @0, ReturnValue: Bool @8)`
- `IsPortOutput(Self: Struct<BRLuauPortRef> @0, ReturnValue: Bool @8)`

## BRLuauContentLibrary

- `GetAllAmbiences(ReturnValue: Array @0)`
- `GetAllAudios(ReturnValue: Array @0)`
- `GetAllBotAIs(ReturnValue: Array @0)`
- `GetAllBrickAssets(ReturnValue: Array @0)`
- `GetAllChatCommands(ReturnValue: Array @0)`
- `GetAllComponents(ReturnValue: Array @0)`
- `GetAllDamageTypes(ReturnValue: Array @0)`
- `GetAllEntities(World: Object<World> @0, ReturnValue: Array @8)`
- `GetAllExplosions(ReturnValue: Array @0)`
- `GetAllFonts(ReturnValue: Array @0)`
- `GetAllGameRules(ReturnValue: Array @0)`
- `GetAllItems(ReturnValue: Array @0)`
- `GetAllMusic(ReturnValue: Array @0)`
- `GetAllOneShotAudios(ReturnValue: Array @0)`
- `GetAllParticles(ReturnValue: Array @0)`
- `GetAllPickups(ReturnValue: Array @0)`
- `GetAllPrefabs(ReturnValue: Array @0)`
- `GetAllProjectiles(ReturnValue: Array @0)`
- `GetAllSounds(ReturnValue: Array @0)`
- `GetAllSpaceTextures(ReturnValue: Array @0)`
- `GetAllWeaponResources(ReturnValue: Array @0)`
- `GetAllWeapons(ReturnValue: Array @0)`
- `GetAllWheelEngineAudios(ReturnValue: Array @0)`
- `GetAmbience(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetAudio(ID: Struct<WireString> @0, ReturnValue: Object<BrickAudioDescriptor> @10)`
- `GetBotAI(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetBrickAsset(ID: Struct<WireString> @0, ReturnValue: Object<BrickAsset> @10)`
- `GetChatCommand(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetComponent(ID: Struct<WireString> @0, ReturnValue: Object<BCSComponentTypeBase> @10)`
- `GetDamageType(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetEntity(ID: Struct<WireString> @0, World: Object<World> @10, ReturnValue: Class @18)`
- `GetExplosion(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetFont(ID: Struct<WireString> @0, ReturnValue: Object<BrickFontDescriptor> @10)`
- `GetGameRule(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetItem(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetMusic(ID: Struct<WireString> @0, ReturnValue: Object<MusicDescriptor> @10)`
- `GetOneShotAudio(ID: Struct<WireString> @0, ReturnValue: Object<BrickOneShotAudioDescriptor> @10)`
- `GetParticle(ID: Struct<WireString> @0, ReturnValue: Object<BrickParticleSystemDescriptor> @10)`
- `GetPickup(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetPrefab(ID: Struct<WireString> @0, OutPrefab: Struct<BRBundlePathRef> @10, ReturnValue: Bool @20)`
- `GetProjectile(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetSound(ID: Struct<WireString> @0, ReturnValue: Object<SoundBase> @10)`
- `GetSpaceTexture(ID: Struct<WireString> @0, ReturnValue: Object<BRSpaceTextureData> @10)`
- `GetWeapon(ID: Struct<WireString> @0, ReturnValue: Class @10)`
- `GetWeaponResource(ID: Struct<WireString> @0, ReturnValue: Object<BRWeaponResource> @10)`
- `GetWheelEngineAudio(ID: Struct<WireString> @0, ReturnValue: Object<BrickWheelEngineAudioDescriptor> @10)`

## BRLuauDeveloperLibrary

- `ApplyGameSettings()`
- `ApplyPlayerPart(World: Object<World> @0, Index: Int @8, ReturnValue: Bool @C)`
- `ClickInventorySlot(World: Object<World> @0, Slot: Int @8, bSecondary: Bool @C, ReturnValue: Bool @D)`
- `ClickWidget(World: Object<World> @0, Path: Struct<WireString> @8, Index: Int @18, ReturnValue: Bool @1C)`
- `CloseDialogs(World: Object<World> @0, ReturnValue: Int @8)`
- `DescribeInventory(World: Object<World> @0, ReturnValue: Struct<WireString> @8)`
- `DragWidget(World: Object<World> @0, Path: Struct<WireString> @8, Index: Int @18, ToPath: Struct<WireString> @20, ToIndex: Int @30, ReturnValue: Bool @34)`
- `EquipItem(World: Object<World> @0, Index: Int @8, ReturnValue: Bool @C)`
- `EquipItemNamed(World: Object<World> @0, Name: Struct<WireString> @8, ReturnValue: Bool @18)`
- `EquipTool(World: Object<World> @0, Name: Struct<WireString> @8, ReturnValue: Bool @18)`
- `Exec(World: Object<World> @0, Command: Struct<WireString> @8, ReturnValue: Bool @18)`
- `Explode(World: Object<World> @0, ExplosionId: Struct<WireString> @8, Location: Struct<Vector> @18, Normal: Struct<Vector> @30, Scale: Struct<Vector> @48, DamageMultiplier: Double @60, bSpawnProjectiles: Bool @68, ReturnValue: Bool @69)`
- `GetAwakeDebrisBodies(World: Object<World> @0, ReturnValue: Int @8)`
- `GetDebrisPhysicsBodies(World: Object<World> @0, ReturnValue: Int @8)`
- `GetPendingBrickUpdates(World: Object<World> @0, ReturnValue: Int @8)`
- `GetWeaponInputState(World: Object<World> @0, Name: Struct<WireString> @8, ReturnValue: Struct<WireString> @18)`
- `HoldBrick(World: Object<World> @0, AssetName: Struct<WireString> @8, ReturnValue: Bool @18)`
- `InputKey(World: Object<World> @0, Key: Struct<WireString> @8, bPressed: Bool @18, ReturnValue: Bool @19)`
- `IsDestroying(World: Object<World> @0, ReturnValue: Bool @8)`
- `IsLoadingScreenVisible(World: Object<World> @0, ReturnValue: Bool @8)`
- `OpenDialog(World: Object<World> @0, ClassPath: Struct<WireString> @8, ReturnValue: Bool @18)`
- `PressAction(World: Object<World> @0, Action: Struct<WireString> @8, ReturnValue: Bool @18)`
- `SelectCatalogTab(World: Object<World> @0, Name: Struct<WireString> @8, ReturnValue: Bool @18)`
- `SelectDialogTab(World: Object<World> @0, Index: Int @8, ReturnValue: Bool @C)`
- `SelectWidgetOption(World: Object<World> @0, Path: Struct<WireString> @8, Option: Struct<WireString> @18, ReturnValue: Bool @28)`
- `SetFlying(World: Object<World> @0, bFlying: Bool @8, ReturnValue: Bool @9)`
- `SetGameSetting(Name: Struct<WireString> @0, Value: Struct<WireString> @10, ReturnValue: Bool @20)`
- `SetWeaponInput(World: Object<World> @0, Input: Struct<WireString> @8, bPressed: Bool @18, ReturnValue: Bool @19)`
- `SetWidgetText(World: Object<World> @0, Path: Struct<WireString> @8, Text: Struct<WireString> @18, ReturnValue: Bool @28)`
- `SpawnAllAssets(World: Object<World> @0, Kind: Struct<WireString> @8, Origin: Struct<Vector> @18, Spacing: Double @30, ReturnValue: Int @38)`

## BRLuauEntityLibrary

- `AddWeaponResource(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, Delta: Int @10)`
- `DamageEntity(Self: Object<Actor> @0, Amount: Float @8, DamageType: Class @10, Instigator: Object<BRPlayerState> @18, Location: Struct<Vector> @20, Direction: Struct<Vector> @38, ReturnValue: Float @50)`
- `DeleteEntity(Self: Object<Actor> @0, ReturnValue: Bool @8)`
- `GetFrozen(Self: Object<Actor> @0, ReturnValue: Bool @8)`
- `GetId(Self: Object<Actor> @0, World: Object<World> @8, ReturnValue: Struct<BREntityPersistentHandle> @10)`
- `GetIdEntity(Self: Struct<BREntityPersistentHandle> @0, World: Object<World> @8, ReturnValue: Object<Actor> @10)`
- `GetItemType(Self: Object<BRItemBase> @0, ReturnValue: Class @8)`
- `GetOriginalOwnerId(Self: Object<Actor> @0, ReturnValue: Int @8)`
- `GetOwnerId(Self: Object<Actor> @0, ReturnValue: Int @8)`
- `GetPhysicsEntityBuoyancyScale(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Float @8)`
- `GetPhysicsEntityCollision(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Enum<EBrickCollisionChannels> @8)`
- `GetPhysicsEntityEnableGravity(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Bool @8)`
- `GetPhysicsEntityFrictionMode(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Enum<EWheelTireFriction> @8)`
- `GetPhysicsEntityMassScale(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Float @8)`
- `GetPhysicsEntityReceivesDecals(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Bool @8)`
- `GetPhysicsEntityScale(Self: Object<BRPhysicsMeshEntity> @0, ReturnValue: Double @8)`
- `GetPosition(Self: Object<Actor> @0, ReturnValue: Struct<Vector> @8)`
- `GetProjectileInstigator(Self: Object<BRWeaponProjectile> @0, ReturnValue: Object<BRPlayerState> @8)`
- `GetTransform(Self: Object<Actor> @0, ReturnValue: Struct<Transform> @8)`
- `GetVelocity(Self: Object<Actor> @0, ReturnValue: Struct<Vector> @8)`
- `GetVisible(Self: Object<Actor> @0, ReturnValue: Bool @8)`
- `GetWeaponBotConfig(Self: Object<BRWeaponBase> @0, ReturnValue: Struct<BRLuauWeaponBotConfig> @8)`
- `GetWeaponInfiniteAmmo(Self: Object<BRWeaponBase> @0, ReturnValue: Bool @8)`
- `GetWeaponOuterState(Self: Object<BRWeaponBase> @0, ReturnValue: Enum<EBRWeaponOuterState> @8)`
- `GetWeaponResource(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `GetWeaponResourceMax(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `GetWeaponResourceMin(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `IsIdValid(Self: Struct<BREntityPersistentHandle> @0, World: Object<World> @8, ReturnValue: Bool @10)`
- `IsObjectValid(Self: Object<Object> @0, ReturnValue: Bool @8)`
- `SetEntityColor(Self: Object<Actor> @0, Slot: Int @8, Color: Struct<Color> @C, ReturnValue: Bool @10)`
- `SetFrozen(Self: Object<Actor> @0, bNewFrozen: Bool @8, ReturnValue: Bool @9)`
- `SetPhysicsEntityBuoyancyScale(Self: Object<BRPhysicsMeshEntity> @0, NewBuoyancyScale: Float @8)`
- `SetPhysicsEntityCollision(Self: Object<BRPhysicsMeshEntity> @0, NewChannels: Enum<EBrickCollisionChannels> @8)`
- `SetPhysicsEntityEnableGravity(Self: Object<BRPhysicsMeshEntity> @0, bNewEnableGravity: Bool @8)`
- `SetPhysicsEntityFrictionMode(Self: Object<BRPhysicsMeshEntity> @0, NewFrictionMode: Enum<EWheelTireFriction> @8)`
- `SetPhysicsEntityMassScale(Self: Object<BRPhysicsMeshEntity> @0, NewMassScale: Float @8)`
- `SetPhysicsEntityReceivesDecals(Self: Object<BRPhysicsMeshEntity> @0, bNewReceivesDecals: Bool @8)`
- `SetPhysicsEntityScale(Self: Object<BRPhysicsMeshEntity> @0, NewScale: Double @8)`
- `SetTransform(Self: Object<Actor> @0, NewTransform: Struct<Transform> @8, ReturnValue: Bool @68)`
- `SetVelocity(Self: Object<Actor> @0, NewVelocity: Struct<Vector> @8, ReturnValue: Bool @20)`
- `SetVisible(Self: Object<Actor> @0, bNewVisible: Bool @8, ReturnValue: Bool @9)`
- `SetWeaponInfiniteAmmo(Self: Object<BRWeaponBase> @0, bInfinite: Bool @8)`
- `SetWeaponResource(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, Amount: Int @10)`
- `SetWeaponResourceMax(Self: Object<BRWeaponBase> @0, Resource: Object<BRWeaponResource> @8, NewMax: Int @10)`
- `ToLocal(Self: Object<Actor> @0, Position: Struct<Vector> @8, ReturnValue: Struct<Vector> @20)`
- `ToLocalVector(Self: Object<Actor> @0, Vector: Struct<Vector> @8, ReturnValue: Struct<Vector> @20)`
- `ToWorld(Self: Object<Actor> @0, Position: Struct<Vector> @8, ReturnValue: Struct<Vector> @20)`
- `ToWorldVector(Self: Object<Actor> @0, Vector: Struct<Vector> @8, ReturnValue: Struct<Vector> @20)`

## BRLuauEnvironmentLibrary

- `GetAmbience(World: Object<World> @0, ReturnValue: Object<BRAmbienceEnvironment> @8)`
- `GetGround(World: Object<World> @0, ReturnValue: Object<BRGroundEnvironment> @8)`
- `GetSky(World: Object<World> @0, ReturnValue: Object<BRSkyEnvironment> @8)`
- `GetSpace(World: Object<World> @0, ReturnValue: Object<BRSpaceEnvironment> @8)`
- `GetStudio(World: Object<World> @0, ReturnValue: Object<BRStudioEnvironment> @8)`
- `GetWater(World: Object<World> @0, ReturnValue: Object<BRWaterEnvironment> @8)`
- `Reset(World: Object<World> @0)`

## BRLuauGameModeLibrary

- `AddRule(RuleType: Class @0, World: Object<World> @8, ReturnValue: Object<BRGameModeRule> @10)`
- `AnchorPlayerToTeam(Player: Object<BRPlayerState> @0, bAnchored: Bool @8, World: Object<World> @10)`
- `DrawRound(World: Object<World> @0)`
- `FindRule(RuleType: Class @0, World: Object<World> @8, ReturnValue: Object<BRGameModeRule> @10)`
- `FindTeam(Name: Struct<WireString> @0, World: Object<World> @10, ReturnValue: Object<BRGameModeTeam> @18)`
- `GetBuilderTeam(World: Object<World> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetDescription(World: Object<World> @0, ReturnValue: Struct<WireString> @8)`
- `GetIsRoundTransition(World: Object<World> @0, ReturnValue: Bool @8)`
- `GetIsRunning(World: Object<World> @0, ReturnValue: Bool @8)`
- `GetName(World: Object<World> @0, ReturnValue: Struct<WireString> @8)`
- `GetRound(World: Object<World> @0, ReturnValue: Int @8)`
- `GetRoundElapsed(World: Object<World> @0, ReturnValue: Double @8)`
- `GetRules(World: Object<World> @0, ReturnValue: Array @8)`
- `GetTeams(World: Object<World> @0, ReturnValue: Array @8)`
- `GetUnaffiliatedTeam(World: Object<World> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `IsPlayerAnchored(Player: Object<BRPlayerState> @0, World: Object<World> @8, ReturnValue: Bool @10)`
- `MarkFinalRound(World: Object<World> @0)`
- `NextRound(World: Object<World> @0, bImmediate: Bool @8)`
- `RemoveRule(Rule: Object<BRGameModeRule> @0, World: Object<World> @8)`
- `ResetGameMode(World: Object<World> @0)`
- `WinPlayer(Player: Object<BRPlayerState> @0, World: Object<World> @8)`
- `WinPlayers(Players: Array @0, World: Object<World> @10)`
- `WinTeam(Team: Object<BRGameModeTeam> @0, World: Object<World> @8)`
- `WinTeams(Teams: Array @0, World: Object<World> @10)`

## BRLuauGameRuleLibrary

- `AddCharacterRule(Self: Object<BRCharacter> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `AddTeamRule(Self: Object<BRGameModeTeam> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `FindCharacterRule(Self: Object<BRCharacter> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `FindTeamRule(Self: Object<BRGameModeTeam> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `GetCharacterEffectiveRule(Self: Object<BRCharacter> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `GetCharacterRules(Self: Object<BRCharacter> @0, ReturnValue: Array @8)`
- `GetPlayerEffectiveRule(Self: Object<BRPlayerState> @0, RuleType: Class @8, World: Object<World> @10, ReturnValue: Object<BRGameModeRule> @18)`
- `GetRuleAffectedCharacters(Self: Object<BRGameModeRule> @0, ReturnValue: Array @8)`
- `GetRuleCharacter(Self: Object<BRGameModeRule> @0, ReturnValue: Object<BRCharacter> @8)`
- `GetRuleId(Self: Object<BRGameModeRule> @0, ReturnValue: Int @8)`
- `GetRuleIsActive(Self: Object<BRGameModeRule> @0, ReturnValue: Bool @8)`
- `GetRuleIsModeWide(Self: Object<BRGameModeRule> @0, ReturnValue: Bool @8)`
- `GetRuleTeam(Self: Object<BRGameModeRule> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetRuleType(Self: Object<BRGameModeRule> @0, ReturnValue: Class @8)`
- `GetTeamEffectiveRule(Self: Object<BRGameModeTeam> @0, RuleType: Class @8, ReturnValue: Object<BRGameModeRule> @10)`
- `GetTeamRules(Self: Object<BRGameModeTeam> @0, ReturnValue: Array @8)`
- `OwnRuleSubscription(Self: Object<BRGameModeRule> @0, Subscription: Struct<BRHookSubscription> @8, World: Object<World> @10, ReturnValue: Struct<BRHookSubscription> @18)`
- `RemoveCharacterRule(Self: Object<BRCharacter> @0, Rule: Object<BRGameModeRule> @8)`
- `RemoveRule(Self: Object<BRGameModeRule> @0)`
- `RemoveTeamRule(Self: Object<BRGameModeTeam> @0, Rule: Object<BRGameModeRule> @8)`
- `RuleAffectsCharacter(Self: Object<BRGameModeRule> @0, Character: Object<BRCharacter> @8, ReturnValue: Bool @10)`
- `RuleAffectsPlayer(Self: Object<BRGameModeRule> @0, Player: Object<BRPlayerState> @8, ReturnValue: Bool @10)`

## BRLuauGridLibrary

- `AnyInBox(Self: Object<BrickGridActor> @0, Min: Struct<IntVector> @8, Max: Struct<IntVector> @14, ReturnValue: Bool @20)`
- `AnyInSphere(Self: Object<BrickGridActor> @0, Center: Struct<Vector> @8, Radius: Double @20, ReturnValue: Bool @28)`
- `FindInBox(Self: Object<BrickGridActor> @0, Min: Struct<IntVector> @8, Max: Struct<IntVector> @14, OutBrick: Struct<BrickHandle> @20, ReturnValue: Bool @28)`
- `FindInSphere(Self: Object<BrickGridActor> @0, Center: Struct<Vector> @8, Radius: Double @20, OutBrick: Struct<BrickHandle> @28, ReturnValue: Bool @30)`
- `GetBricks(Self: Object<BrickGridActor> @0, ReturnValue: Array @8)`
- `GetCount(Self: Object<BrickGridActor> @0, ReturnValue: Int @8)`
- `GetDestructibleCount(Self: Object<BrickGridActor> @0, ReturnValue: Int @8)`
- `GetLiveCount(Self: Object<BrickGridActor> @0, ReturnValue: Int @8)`
- `GetLocalBounds(Self: Object<BrickGridActor> @0, ReturnValue: Struct<BRLuauGridBounds> @8)`
- `InBox(Self: Object<BrickGridActor> @0, Min: Struct<IntVector> @8, Max: Struct<IntVector> @14, MaxResults: Int @20, ReturnValue: Array @28)`
- `InSphere(Self: Object<BrickGridActor> @0, Center: Struct<Vector> @8, Radius: Double @20, MaxResults: Int @28, ReturnValue: Array @30)`
- `Raycast(Self: Object<BrickGridActor> @0, Origin: Struct<Vector> @8, Direction: Struct<Vector> @20, OutHit: Struct<BRLuauGridHit> @38, MaxDistance: Double @78, Channels: Enum<EBrickCollisionChannels> @80, ReturnValue: Bool @81)`
- `Sweep(Self: Object<BrickGridActor> @0, Origin: Struct<Vector> @8, Direction: Struct<Vector> @20, Radius: Double @38, OutHit: Struct<BRLuauGridHit> @40, MaxDistance: Double @80, Channels: Enum<EBrickCollisionChannels> @88, ReturnValue: Bool @89)`

## BRLuauHookLibrary

- `DisconnectSubscription(Self: Struct<BRHookSubscription> @0, World: Object<World> @8)`
- `IsSubscriptionAlive(Self: Struct<BRHookSubscription> @0, ReturnValue: Bool @8)`

## BRLuauMathLibrary

- `ColorFromHex(Hex: Struct<WireString> @0, ReturnValue: Struct<Color> @10)`
- `ColorLerp(Self: Struct<Color> @0, Other: Struct<Color> @4, Alpha: Double @8, ReturnValue: Struct<Color> @10)`
- `ColorToHex(Self: Struct<Color> @0, ReturnValue: Struct<WireString> @8)`
- `ColorToLinear(Self: Struct<Color> @0, ReturnValue: Struct<LinearColor> @4)`
- `ColorToLinearRaw(Self: Struct<Color> @0, ReturnValue: Struct<LinearColor> @4)`
- `ColorWithAlpha(Self: Struct<Color> @0, Alpha: Byte @4, ReturnValue: Struct<Color> @8)`
- `LinearColorClamp(Self: Struct<LinearColor> @0, Min: Float @10, Max: Float @14, ReturnValue: Struct<LinearColor> @18)`
- `LinearColorDesaturate(Self: Struct<LinearColor> @0, Amount: Float @10, ReturnValue: Struct<LinearColor> @14)`
- `LinearColorDistance(Self: Struct<LinearColor> @0, Other: Struct<LinearColor> @10, ReturnValue: Float @20)`
- `LinearColorEquals(Self: Struct<LinearColor> @0, Other: Struct<LinearColor> @10, Tolerance: Float @20, ReturnValue: Bool @24)`
- `LinearColorFromHSV(Hue: Float @0, Saturation: Float @4, Value: Float @8, Alpha: Float @C, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorFromHex(Hex: Struct<WireString> @0, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorHsvToRgb(Self: Struct<LinearColor> @0, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorIsAlmostBlack(Self: Struct<LinearColor> @0, ReturnValue: Bool @10)`
- `LinearColorLerp(Self: Struct<LinearColor> @0, Other: Struct<LinearColor> @10, Alpha: Float @20, ReturnValue: Struct<LinearColor> @24)`
- `LinearColorLerpHSV(Self: Struct<LinearColor> @0, Other: Struct<LinearColor> @10, Alpha: Float @20, ReturnValue: Struct<LinearColor> @24)`
- `LinearColorLerpOklab(Self: Struct<LinearColor> @0, Other: Struct<LinearColor> @10, Alpha: Float @20, ReturnValue: Struct<LinearColor> @24)`
- `LinearColorLuminance(Self: Struct<LinearColor> @0, ReturnValue: Float @10)`
- `LinearColorMaximum(Self: Struct<LinearColor> @0, ReturnValue: Float @10)`
- `LinearColorMinimum(Self: Struct<LinearColor> @0, ReturnValue: Float @10)`
- `LinearColorOklabToRgb(Self: Struct<LinearColor> @0, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorRgbToHsv(Self: Struct<LinearColor> @0, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorRgbToOklab(Self: Struct<LinearColor> @0, ReturnValue: Struct<LinearColor> @10)`
- `LinearColorToColor(Self: Struct<LinearColor> @0, SRGB: Bool @10, ReturnValue: Struct<Color> @14)`
- `LinearColorToHex(Self: Struct<LinearColor> @0, SRGB: Bool @10, ReturnValue: Struct<WireString> @18)`
- `LinearColorWithAlpha(Self: Struct<LinearColor> @0, Alpha: Float @10, ReturnValue: Struct<LinearColor> @14)`
- `QuatAngle(Self: Struct<Quat> @0, ReturnValue: Double @20)`
- `QuatAngularDistance(Self: Struct<Quat> @0, Other: Struct<Quat> @20, ReturnValue: Double @40)`
- `QuatAxis(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `QuatDot(Self: Struct<Quat> @0, Other: Struct<Quat> @20, ReturnValue: Double @40)`
- `QuatEquals(Self: Struct<Quat> @0, Other: Struct<Quat> @20, Tolerance: Double @40, ReturnValue: Bool @48)`
- `QuatEuler(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `QuatExp(Self: Struct<Quat> @0, ReturnValue: Struct<Quat> @20)`
- `QuatForward(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `QuatFromAxisAngle(Axis: Struct<Vector> @0, Angle: Double @18, ReturnValue: Struct<Quat> @20)`
- `QuatFromTo(From: Struct<Vector> @0, To: Struct<Vector> @18, ReturnValue: Struct<Quat> @30)`
- `QuatInverse(Self: Struct<Quat> @0, ReturnValue: Struct<Quat> @20)`
- `QuatIsIdentity(Self: Struct<Quat> @0, Tolerance: Double @20, ReturnValue: Bool @28)`
- `QuatIsNormalized(Self: Struct<Quat> @0, ReturnValue: Bool @20)`
- `QuatLength(Self: Struct<Quat> @0, ReturnValue: Double @20)`
- `QuatLengthSquared(Self: Struct<Quat> @0, ReturnValue: Double @20)`
- `QuatLog(Self: Struct<Quat> @0, ReturnValue: Struct<Quat> @20)`
- `QuatNormalized(Self: Struct<Quat> @0, Tolerance: Double @20, ReturnValue: Struct<Quat> @28)`
- `QuatRight(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `QuatRotate(Self: Struct<Quat> @0, Vector: Struct<Vector> @20, ReturnValue: Struct<Vector> @38)`
- `QuatRotationVector(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `QuatRotator(Self: Struct<Quat> @0, ReturnValue: Struct<Rotator> @20)`
- `QuatShortestArc(Self: Struct<Quat> @0, Other: Struct<Quat> @20, ReturnValue: Struct<Quat> @40)`
- `QuatSlerp(Self: Struct<Quat> @0, Other: Struct<Quat> @20, Alpha: Double @40, ReturnValue: Struct<Quat> @48)`
- `QuatSlerpFullPath(Self: Struct<Quat> @0, Other: Struct<Quat> @20, Alpha: Double @40, ReturnValue: Struct<Quat> @48)`
- `QuatTwistAngle(Self: Struct<Quat> @0, Axis: Struct<Vector> @20, ReturnValue: Double @38)`
- `QuatUnrotate(Self: Struct<Quat> @0, Vector: Struct<Vector> @20, ReturnValue: Struct<Vector> @38)`
- `QuatUp(Self: Struct<Quat> @0, ReturnValue: Struct<Vector> @20)`
- `RotatorClamp(Self: Struct<Rotator> @0, ReturnValue: Struct<Rotator> @18)`
- `RotatorEquals(Self: Struct<Rotator> @0, Other: Struct<Rotator> @18, Tolerance: Double @30, ReturnValue: Bool @38)`
- `RotatorEqualsOrientation(Self: Struct<Rotator> @0, Other: Struct<Rotator> @18, Tolerance: Double @30, ReturnValue: Bool @38)`
- `RotatorEuler(Self: Struct<Rotator> @0, ReturnValue: Struct<Vector> @18)`
- `RotatorForward(Self: Struct<Rotator> @0, ReturnValue: Struct<Vector> @18)`
- `RotatorFromDirection(Direction: Struct<Vector> @0, ReturnValue: Struct<Rotator> @18)`
- `RotatorInverse(Self: Struct<Rotator> @0, ReturnValue: Struct<Rotator> @18)`
- `RotatorIsNearlyZero(Self: Struct<Rotator> @0, Tolerance: Double @18, ReturnValue: Bool @20)`
- `RotatorLerp(Self: Struct<Rotator> @0, Other: Struct<Rotator> @18, Alpha: Double @30, ReturnValue: Struct<Rotator> @38)`
- `RotatorLerpFullPath(Self: Struct<Rotator> @0, Other: Struct<Rotator> @18, Alpha: Double @30, ReturnValue: Struct<Rotator> @38)`
- `RotatorNormalized(Self: Struct<Rotator> @0, ReturnValue: Struct<Rotator> @18)`
- `RotatorQuat(Self: Struct<Rotator> @0, ReturnValue: Struct<Quat> @18)`
- `RotatorRight(Self: Struct<Rotator> @0, ReturnValue: Struct<Vector> @18)`
- `RotatorRotate(Self: Struct<Rotator> @0, Vector: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `RotatorUnrotate(Self: Struct<Rotator> @0, Vector: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `RotatorUp(Self: Struct<Rotator> @0, ReturnValue: Struct<Vector> @18)`
- `TransformBlend(Self: Struct<Transform> @0, Other: Struct<Transform> @60, Alpha: Double @C0, ReturnValue: Struct<Transform> @C8)`
- `TransformDeterminant(Self: Struct<Transform> @0, ReturnValue: Double @60)`
- `TransformEquals(Self: Struct<Transform> @0, Other: Struct<Transform> @60, Tolerance: Double @C0, ReturnValue: Bool @C8)`
- `TransformForward(Self: Struct<Transform> @0, ReturnValue: Struct<Vector> @60)`
- `TransformInverse(Self: Struct<Transform> @0, ReturnValue: Struct<Transform> @60)`
- `TransformInversePosition(Self: Struct<Transform> @0, Position: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformInversePositionNoScale(Self: Struct<Transform> @0, Position: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformInverseRotation(Self: Struct<Transform> @0, Rotation: Struct<Quat> @60, ReturnValue: Struct<Quat> @80)`
- `TransformInverseVector(Self: Struct<Transform> @0, Vector: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformInverseVectorNoScale(Self: Struct<Transform> @0, Vector: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformMaximumAxisScale(Self: Struct<Transform> @0, ReturnValue: Double @60)`
- `TransformMinimumAxisScale(Self: Struct<Transform> @0, ReturnValue: Double @60)`
- `TransformPosition(Self: Struct<Transform> @0, Position: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformPositionNoScale(Self: Struct<Transform> @0, Position: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformRelativeTo(Self: Struct<Transform> @0, Other: Struct<Transform> @60, ReturnValue: Struct<Transform> @C0)`
- `TransformRelativeToReverse(Self: Struct<Transform> @0, Other: Struct<Transform> @60, ReturnValue: Struct<Transform> @C0)`
- `TransformRight(Self: Struct<Transform> @0, ReturnValue: Struct<Vector> @60)`
- `TransformRotation(Self: Struct<Transform> @0, Rotation: Struct<Quat> @60, ReturnValue: Struct<Quat> @80)`
- `TransformRotator(Self: Struct<Transform> @0, ReturnValue: Struct<Rotator> @60)`
- `TransformUp(Self: Struct<Transform> @0, ReturnValue: Struct<Vector> @60)`
- `TransformVector(Self: Struct<Transform> @0, Vector: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `TransformVectorNoScale(Self: Struct<Transform> @0, Vector: Struct<Vector> @60, ReturnValue: Struct<Vector> @78)`
- `Vector2Ceil(Self: Struct<Vector2D> @0, ReturnValue: Struct<IntPoint> @10)`
- `Vector2Cross(Self: Struct<Vector2D> @0, Other: Struct<Vector2D> @10, ReturnValue: Double @20)`
- `Vector2Distance(Self: Struct<Vector2D> @0, Other: Struct<Vector2D> @10, ReturnValue: Double @20)`
- `Vector2DistanceSquared(Self: Struct<Vector2D> @0, Other: Struct<Vector2D> @10, ReturnValue: Double @20)`
- `Vector2Dot(Self: Struct<Vector2D> @0, Other: Struct<Vector2D> @10, ReturnValue: Double @20)`
- `Vector2Floor(Self: Struct<Vector2D> @0, ReturnValue: Struct<IntPoint> @10)`
- `Vector2IsNearlyZero(Self: Struct<Vector2D> @0, Tolerance: Double @10, ReturnValue: Bool @18)`
- `Vector2Length(Self: Struct<Vector2D> @0, ReturnValue: Double @10)`
- `Vector2LengthSquared(Self: Struct<Vector2D> @0, ReturnValue: Double @10)`
- `Vector2Lerp(Self: Struct<Vector2D> @0, Other: Struct<Vector2D> @10, Alpha: Double @20, ReturnValue: Struct<Vector2D> @28)`
- `Vector2Normalized(Self: Struct<Vector2D> @0, Tolerance: Double @10, ReturnValue: Struct<Vector2D> @18)`
- `Vector2Perpendicular(Self: Struct<Vector2D> @0, ReturnValue: Struct<Vector2D> @10)`
- `Vector2Round(Self: Struct<Vector2D> @0, ReturnValue: Struct<IntPoint> @10)`
- `Vector2iToVector2(Self: Struct<IntPoint> @0, ReturnValue: Struct<Vector2D> @8)`
- `Vector3Ceil(Self: Struct<Vector> @0, ReturnValue: Struct<IntVector> @18)`
- `Vector3Cross(Self: Struct<Vector> @0, Other: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `Vector3Distance(Self: Struct<Vector> @0, Other: Struct<Vector> @18, ReturnValue: Double @30)`
- `Vector3DistanceSquared(Self: Struct<Vector> @0, Other: Struct<Vector> @18, ReturnValue: Double @30)`
- `Vector3Dot(Self: Struct<Vector> @0, Other: Struct<Vector> @18, ReturnValue: Double @30)`
- `Vector3Floor(Self: Struct<Vector> @0, ReturnValue: Struct<IntVector> @18)`
- `Vector3IsNearlyZero(Self: Struct<Vector> @0, Tolerance: Double @18, ReturnValue: Bool @20)`
- `Vector3Length(Self: Struct<Vector> @0, ReturnValue: Double @18)`
- `Vector3LengthSquared(Self: Struct<Vector> @0, ReturnValue: Double @18)`
- `Vector3Lerp(Self: Struct<Vector> @0, Other: Struct<Vector> @18, Alpha: Double @30, ReturnValue: Struct<Vector> @38)`
- `Vector3Normalized(Self: Struct<Vector> @0, Tolerance: Double @18, ReturnValue: Struct<Vector> @20)`
- `Vector3ProjectOn(Self: Struct<Vector> @0, Target: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `Vector3ProjectOnNormal(Self: Struct<Vector> @0, Normal: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `Vector3Reflect(Self: Struct<Vector> @0, Normal: Struct<Vector> @18, ReturnValue: Struct<Vector> @30)`
- `Vector3Round(Self: Struct<Vector> @0, ReturnValue: Struct<IntVector> @18)`
- `Vector3iToVector3(Self: Struct<IntVector> @0, ReturnValue: Struct<Vector> @10)`
- `Vector4Distance(Self: Struct<Vector4> @0, Other: Struct<Vector4> @20, ReturnValue: Double @40)`
- `Vector4DistanceSquared(Self: Struct<Vector4> @0, Other: Struct<Vector4> @20, ReturnValue: Double @40)`
- `Vector4Dot(Self: Struct<Vector4> @0, Other: Struct<Vector4> @20, ReturnValue: Double @40)`
- `Vector4IsNearlyZero(Self: Struct<Vector4> @0, Tolerance: Double @20, ReturnValue: Bool @28)`
- `Vector4Length(Self: Struct<Vector4> @0, ReturnValue: Double @20)`
- `Vector4LengthSquared(Self: Struct<Vector4> @0, ReturnValue: Double @20)`
- `Vector4Lerp(Self: Struct<Vector4> @0, Other: Struct<Vector4> @20, Alpha: Double @40, ReturnValue: Struct<Vector4> @48)`
- `Vector4Normalized(Self: Struct<Vector4> @0, Tolerance: Double @20, ReturnValue: Struct<Vector4> @28)`

## BRLuauNavLibrary

- `FindRandomPoint(Origin: Struct<Vector> @0, MinRadius: Float @18, MaxRadius: Float @1C, OutPoint: Struct<Vector> @20, World: Object<World> @38, TeamChannel: Int @40, ReturnValue: Bool @44)`
- `IsEnabled(ReturnValue: Bool @0)`
- `IsReachable(Start: Struct<Vector> @0, Goal: Struct<Vector> @18, World: Object<World> @30, TeamChannel: Int @38, ReturnValue: Bool @3C)`
- `RequestPath(Start: Struct<Vector> @0, Goal: Struct<Vector> @18, World: Object<World> @30, Options: Struct<BRLuauNavQueryOptions> @38, ReturnValue: Struct<BRLuauNavQuery> @48)`

## BRLuauNavQueryLibrary

- `Cancel(Self: Struct<BRLuauNavQuery> @0)`
- `GetGoal(Self: Struct<BRLuauNavQuery> @0, ReturnValue: Struct<Vector> @10)`
- `GetStatus(Self: Struct<BRLuauNavQuery> @0, ReturnValue: Enum<EBRLuauNavPathStatus> @10)`
- `GetWaypoints(Self: Struct<BRLuauNavQuery> @0, ReturnValue: Array @10)`
- `IsReady(Self: Struct<BRLuauNavQuery> @0, ReturnValue: Bool @10)`

## BRLuauPickupLibrary

- `DisablePickup(Self: Object<BRPickupBase> @0, Timeout: Float @8)`
- `GetPickupAutoDisable(Self: Object<BRPickupBase> @0, ReturnValue: Bool @8)`
- `GetPickupRespawnTime(Self: Object<BRPickupBase> @0, ReturnValue: Float @8)`
- `GetPickupSourceBrick(Self: Object<BRPickupBase> @0, ReturnValue: Struct<BrickHandle> @8)`
- `GetPickupType(Self: Object<BRPickupBase> @0, ReturnValue: Class @8)`
- `IsPickupEnabled(Self: Object<BRPickupBase> @0, ReturnValue: Bool @8)`
- `SetPickupEnabled(Self: Object<BRPickupBase> @0, bEnabled: Bool @8)`
- `TakePickup(Self: Object<BRPickupBase> @0, Character: Object<BRCharacter> @8)`

## BRLuauPlayerLibrary

- `AddCharacterResource(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, Delta: Int @10)`
- `AddPlayerLeaderboardValue(Self: Object<BRPlayerState> @0, Key: Struct<WireString> @8, Delta: Int64 @18, World: Object<World> @20)`
- `AddTeamLeaderboardValue(Self: Object<BRGameModeTeam> @0, Key: Struct<WireString> @8, Delta: Int64 @18, World: Object<World> @20)`
- `ClearCharacterInventory(Self: Object<BRCharacter> @0)`
- `EquipCharacterSlot(Self: Object<BRCharacter> @0, Slot: Int @8)`
- `GetCharacterAimDirection(Self: Object<BRCharacter> @0, ReturnValue: Struct<Vector> @8)`
- `GetCharacterBotAI(Self: Object<BRCharacter> @0, ReturnValue: Object<BRBotAI> @8)`
- `GetCharacterBotName(Self: Object<BRCharacter> @0, ReturnValue: Struct<WireString> @8)`
- `GetCharacterDisplayName(Self: Object<BRCharacter> @0, ReturnValue: Struct<WireString> @8)`
- `GetCharacterEquippedSlot(Self: Object<BRCharacter> @0, ReturnValue: Int @8)`
- `GetCharacterEyePosition(Self: Object<BRCharacter> @0, ReturnValue: Struct<Vector> @8)`
- `GetCharacterHealth(Self: Object<BRCharacter> @0, ReturnValue: Float @8)`
- `GetCharacterHeldItem(Self: Object<BRCharacter> @0, ReturnValue: Object<BRItemBase> @8)`
- `GetCharacterItems(Self: Object<BRCharacter> @0, ReturnValue: Array @8)`
- `GetCharacterMaxHealth(Self: Object<BRCharacter> @0, ReturnValue: Float @8)`
- `GetCharacterPlayer(Self: Object<BRCharacter> @0, ReturnValue: Object<BRPlayerState> @8)`
- `GetCharacterResource(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `GetCharacterResourceMax(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `GetCharacterResourceMin(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, ReturnValue: Int @10)`
- `GetCharacterScale(Self: Object<BRCharacter> @0, ReturnValue: Float @8)`
- `GetCharacterShowBotNametag(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `GetCharacterTeam(Self: Object<BRCharacter> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetCharacterUserName(Self: Object<BRCharacter> @0, ReturnValue: Struct<WireString> @8)`
- `GetCharacterViewRotation(Self: Object<BRCharacter> @0, ReturnValue: Struct<Rotator> @8)`
- `GetCharacterWeaponDamageMultiplier(Self: Object<BRCharacter> @0, ReturnValue: Float @8)`
- `GetPlayerCharacter(Self: Object<BRPlayerState> @0, ReturnValue: Object<BRCharacter> @8)`
- `GetPlayerDisplayName(Self: Object<BRPlayerState> @0, ReturnValue: Struct<WireString> @8)`
- `GetPlayerIsHost(Self: Object<BRPlayerState> @0, ReturnValue: Bool @8)`
- `GetPlayerLeaderboardValue(Self: Object<BRPlayerState> @0, Key: Struct<WireString> @8, ReturnValue: Int64 @18)`
- `GetPlayerNameColor(Self: Object<BRPlayerState> @0, ReturnValue: Struct<Color> @8)`
- `GetPlayerOnlineTime(Self: Object<BRPlayerState> @0, ReturnValue: Double @8)`
- `GetPlayerOwnerId(Self: Object<BRPlayerState> @0, ReturnValue: Int @8)`
- `GetPlayerPaintColor(Self: Object<BRPlayerState> @0, ReturnValue: Struct<Color> @8)`
- `GetPlayerPaintMaterial(Self: Object<BRPlayerState> @0, ReturnValue: Enum<EBrickMaterial> @8)`
- `GetPlayerPaintMaterialAlpha(Self: Object<BRPlayerState> @0, ReturnValue: Byte @8)`
- `GetPlayerPing(Self: Object<BRPlayerState> @0, ReturnValue: Float @8)`
- `GetPlayerRoles(Self: Object<BRPlayerState> @0, ReturnValue: Array @8)`
- `GetPlayerTeam(Self: Object<BRPlayerState> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetPlayerUserId(Self: Object<BRPlayerState> @0, ReturnValue: Struct<WireString> @8)`
- `GetPlayerUserName(Self: Object<BRPlayerState> @0, ReturnValue: Struct<WireString> @8)`
- `GetTeamColor(Self: Object<BRGameModeTeam> @0, ReturnValue: Struct<Color> @8)`
- `GetTeamLeaderboardValue(Self: Object<BRGameModeTeam> @0, Key: Struct<WireString> @8, ReturnValue: Int64 @18)`
- `GetTeamMembers(Self: Object<BRGameModeTeam> @0, ReturnValue: Array @8)`
- `GetTeamName(Self: Object<BRGameModeTeam> @0, ReturnValue: Struct<WireString> @8)`
- `GiveCharacterItem(Self: Object<BRCharacter> @0, ItemType: Class @8, Count: Int @10, ReturnValue: Object<BRItemBase> @18)`
- `HealCharacter(Self: Object<BRCharacter> @0, Amount: Float @8, ReturnValue: Float @C)`
- `IsCharacterBot(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsCharacterCrouched(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsCharacterDead(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsCharacterFlying(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsCharacterGrounded(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsCharacterSwimming(Self: Object<BRCharacter> @0, ReturnValue: Bool @8)`
- `IsTeamBuilder(Self: Object<BRGameModeTeam> @0, ReturnValue: Bool @8)`
- `IsTeamHostileTo(Self: Object<BRGameModeTeam> @0, Other: Object<BRGameModeTeam> @8, ReturnValue: Bool @10)`
- `IsTeamUnaffiliated(Self: Object<BRGameModeTeam> @0, ReturnValue: Bool @8)`
- `KillCharacter(Self: Object<BRCharacter> @0, Instigator: Object<BRPlayerState> @8)`
- `LaunchCharacter(Self: Object<BRCharacter> @0, Velocity: Struct<Vector> @8)`
- `PlayerHasPermission(Self: Object<BRPlayerState> @0, Permission: Struct<WireString> @8, ReturnValue: Bool @18)`
- `PlayerHasRole(Self: Object<BRPlayerState> @0, RoleName: Struct<WireString> @8, World: Object<World> @18, ReturnValue: Bool @20)`
- `PlayerIsTrustedBy(Self: Object<BRPlayerState> @0, UserId: Struct<WireString> @8, ReturnValue: Bool @18)`
- `RemoveCharacterItem(Self: Object<BRCharacter> @0, ItemType: Class @8, Count: Int @10, ReturnValue: Int @14)`
- `RemovePlayerDisplayText(Self: Object<BRPlayerState> @0, ID: Struct<WireString> @8)`
- `RespawnPlayer(Self: Object<BRPlayerState> @0)`
- `RespawnPlayerAt(Self: Object<BRPlayerState> @0, Transform: Struct<Transform> @8)`
- `SendPlayerMessage(Self: Object<BRPlayerState> @0, Message: Struct<WireString> @8)`
- `SendTeamMessage(Self: Object<BRGameModeTeam> @0, Message: Struct<WireString> @8)`
- `SetCharacterBotAI(Self: Object<BRCharacter> @0, AiType: Class @8, ReturnValue: Object<BRBotAI> @10)`
- `SetCharacterBotName(Self: Object<BRCharacter> @0, NewName: Struct<WireString> @8)`
- `SetCharacterMaxHealth(Self: Object<BRCharacter> @0, NewMaxHealth: Float @8)`
- `SetCharacterResource(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, Amount: Int @10)`
- `SetCharacterResourceMax(Self: Object<BRCharacter> @0, Resource: Object<BRWeaponResource> @8, NewMax: Int @10)`
- `SetCharacterScale(Self: Object<BRCharacter> @0, NewScale: Float @8)`
- `SetCharacterShowBotNametag(Self: Object<BRCharacter> @0, bShow: Bool @8)`
- `SetCharacterTeam(Self: Object<BRCharacter> @0, World: Object<World> @8, Team: Object<BRGameModeTeam> @10)`
- `SetCharacterWeaponDamageMultiplier(Self: Object<BRCharacter> @0, NewMultiplier: Float @8)`
- `SetPlayerLeaderboardValue(Self: Object<BRPlayerState> @0, Key: Struct<WireString> @8, Value: Int64 @18, World: Object<World> @20)`
- `SetPlayerTeam(Self: Object<BRPlayerState> @0, World: Object<World> @8, Team: Object<BRGameModeTeam> @10, bRespawn: Bool @18, bMessage: Bool @19)`
- `SetTeamLeaderboardValue(Self: Object<BRGameModeTeam> @0, Key: Struct<WireString> @8, Value: Int64 @18, World: Object<World> @20)`
- `ShowPlayerDisplayText(Self: Object<BRPlayerState> @0, ID: Struct<WireString> @8, Text: Struct<WireString> @18, Options: Struct<BRLuauDisplayTextOptions> @28)`
- `ShowPlayerHint(Self: Object<BRPlayerState> @0, Title: Struct<WireString> @8, Text: Struct<WireString> @18)`
- `ShowPlayerStatus(Self: Object<BRPlayerState> @0, Message: Struct<WireString> @8)`
- `ShowTeamStatus(Self: Object<BRGameModeTeam> @0, Message: Struct<WireString> @8)`

## BRLuauPrefabLibrary

- `GetBrickCount(Self: Struct<BRBundlePathRef> @0, World: Object<World> @10, ReturnValue: Int @18)`
- `GetCharacterPrefabCount(Self: Object<BRCharacter> @0, Prefab: Struct<BRBundlePathRef> @8, ReturnValue: Int @18)`
- `GetEntityCount(Self: Struct<BRBundlePathRef> @0, World: Object<World> @10, ReturnValue: Int @18)`
- `GetId(Self: Struct<BRBundlePathRef> @0, ReturnValue: Struct<WireString> @10)`
- `GetName(Self: Struct<BRBundlePathRef> @0, World: Object<World> @10, ReturnValue: Struct<WireString> @18)`
- `GetValid(Self: Struct<BRBundlePathRef> @0, World: Object<World> @10, ReturnValue: Bool @18)`
- `GiveCharacterPrefab(Self: Object<BRCharacter> @0, Prefab: Struct<BRBundlePathRef> @8, Count: Int @18, ReturnValue: Int @1C)`
- `RemoveCharacterPrefab(Self: Object<BRCharacter> @0, Prefab: Struct<BRBundlePathRef> @8, Count: Int @18, ReturnValue: Int @1C)`

## BRLuauSoundLibrary

- `Play2D(Self: Object<SoundBase> @0, World: Object<World> @8, Volume: Float @10, Pitch: Float @14)`
- `PlayAt(Self: Object<SoundBase> @0, Position: Struct<Vector> @8, World: Object<World> @20, Volume: Float @28, Pitch: Float @2C)`
- `PlayForPlayer(Self: Object<SoundBase> @0, Player: Object<BRPlayerState> @8, Volume: Float @10, Pitch: Float @14, ParamName: Struct<WireString> @18, ParamValue: Float @28)`

## BRLuauTerrainLibrary

- `Apply(Self: Struct<BRLuauTerrainEditor> @0, Center: Struct<Vector> @90, World: Object<World> @A8, Normal: Struct<Vector> @B0, Terrain: Object<BRTerrainBase> @C8, ReturnValue: Bool @D0)`
- `ClearEditorTarget(Self: Struct<BRLuauTerrainEditor> @0)`
- `ClearStyleAll(Self: Struct<BRLuauTerrainStyle> @0)`
- `ClearStyleFields(Self: Struct<BRLuauTerrainStyle> @0, Fields: Enum<EBRLuauTerrainStyleFields> @10)`
- `ClearTerrainEdits(Self: Object<BRTerrainBase> @0)`
- `GetEditorDirection(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Struct<Vector> @90)`
- `GetEditorMode(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Enum<EBRLuauTerrainEditorMode> @90)`
- `GetEditorNormal(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Struct<Vector> @90)`
- `GetEditorPaintColor(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Struct<Color> @90)`
- `GetEditorPinch(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Float @90)`
- `GetEditorRadius(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Int @90)`
- `GetEditorSeed(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Int @90)`
- `GetEditorStrength(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Float @90)`
- `GetEditorStyle(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Struct<BRLuauTerrainStyle> @90)`
- `GetEditorStyleReset(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Enum<EBRLuauTerrainStyleFields> @90)`
- `GetEditorSurfaceOnly(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Bool @90)`
- `GetEditorTarget(Self: Struct<BRLuauTerrainEditor> @0, OutTarget: Struct<Vector> @90, ReturnValue: Bool @A8)`
- `GetEditorTerrain(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Object<BRTerrainBase> @90)`
- `GetEditorUseDefaultStyle(Self: Struct<BRLuauTerrainEditor> @0, ReturnValue: Bool @90)`
- `GetStyleBlockSize(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Enum<EBRDrillWidth> @10, ReturnValue: Bool @11)`
- `GetStyleBumpWidth(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Enum<EBRDrillWidth> @10, ReturnValue: Bool @11)`
- `GetStyleBumpiness(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Int @10, ReturnValue: Bool @14)`
- `GetStyleFields(Self: Struct<BRLuauTerrainStyle> @0, ReturnValue: Enum<EBRLuauTerrainStyleFields> @10)`
- `GetStyleFlowers(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Bool @10, ReturnValue: Bool @11)`
- `GetStylePlateOffset(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Enum<EBRDrillPlateOffset> @10, ReturnValue: Bool @11)`
- `GetStyleRamps(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Bool @10, ReturnValue: Bool @11)`
- `GetStyleScattered(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Bool @10, ReturnValue: Bool @11)`
- `GetStyleStepHeight(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Enum<EBRDrillStepHeight> @10, ReturnValue: Bool @11)`
- `GetStyleTiles(Self: Struct<BRLuauTerrainStyle> @0, OutValue: Bool @10, ReturnValue: Bool @11)`
- `GetTerrainBuildGrid(Self: Object<BRTerrainBase> @0, ReturnValue: Object<BrickGridActor> @8)`
- `GetTerrainHasEdits(Self: Object<BRTerrainBase> @0, ReturnValue: Bool @8)`
- `GetTerrainIsBounded(Self: Object<BRTerrainBase> @0, ReturnValue: Bool @8)`
- `GetTerrainTransform(Self: Object<BRTerrainBase> @0, ReturnValue: Struct<Transform> @8)`
- `PresetBoulders(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetMeadow(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetPath(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetPaved(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetRubble(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetSmooth(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetSpires(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `PresetTerraces(ReturnValue: Struct<BRLuauTerrainStyle> @0)`
- `SetEditorDirection(Self: Struct<BRLuauTerrainEditor> @0, NewDirection: Struct<Vector> @90)`
- `SetEditorMode(Self: Struct<BRLuauTerrainEditor> @0, NewMode: Enum<EBRLuauTerrainEditorMode> @90)`
- `SetEditorNormal(Self: Struct<BRLuauTerrainEditor> @0, NewNormal: Struct<Vector> @90)`
- `SetEditorPaintColor(Self: Struct<BRLuauTerrainEditor> @0, NewColor: Struct<Color> @90)`
- `SetEditorPinch(Self: Struct<BRLuauTerrainEditor> @0, NewPinch: Float @90)`
- `SetEditorRadius(Self: Struct<BRLuauTerrainEditor> @0, NewRadius: Int @90)`
- `SetEditorSeed(Self: Struct<BRLuauTerrainEditor> @0, NewSeed: Int @90)`
- `SetEditorStrength(Self: Struct<BRLuauTerrainEditor> @0, NewStrength: Float @90)`
- `SetEditorStyle(Self: Struct<BRLuauTerrainEditor> @0, NewStyle: Struct<BRLuauTerrainStyle> @90)`
- `SetEditorStyleReset(Self: Struct<BRLuauTerrainEditor> @0, NewReset: Enum<EBRLuauTerrainStyleFields> @90)`
- `SetEditorSurfaceOnly(Self: Struct<BRLuauTerrainEditor> @0, bNewSurfaceOnly: Bool @90)`
- `SetEditorTarget(Self: Struct<BRLuauTerrainEditor> @0, NewTarget: Struct<Vector> @90)`
- `SetEditorTerrain(Self: Struct<BRLuauTerrainEditor> @0, NewTerrain: Object<BRTerrainBase> @90)`
- `SetEditorUseDefaultStyle(Self: Struct<BRLuauTerrainEditor> @0, bNewUseDefaultStyle: Bool @90)`
- `SetStyleBlockSize(Self: Struct<BRLuauTerrainStyle> @0, NewValue: Enum<EBRDrillWidth> @10)`
- `SetStyleBumpWidth(Self: Struct<BRLuauTerrainStyle> @0, NewValue: Enum<EBRDrillWidth> @10)`
- `SetStyleBumpiness(Self: Struct<BRLuauTerrainStyle> @0, NewValue: Int @10)`
- `SetStyleFlowers(Self: Struct<BRLuauTerrainStyle> @0, bNewValue: Bool @10)`
- `SetStylePlateOffset(Self: Struct<BRLuauTerrainStyle> @0, NewValue: Enum<EBRDrillPlateOffset> @10)`
- `SetStyleRamps(Self: Struct<BRLuauTerrainStyle> @0, bNewValue: Bool @10)`
- `SetStyleScattered(Self: Struct<BRLuauTerrainStyle> @0, bNewValue: Bool @10)`
- `SetStyleStepHeight(Self: Struct<BRLuauTerrainStyle> @0, NewValue: Enum<EBRDrillStepHeight> @10)`
- `SetStyleTiles(Self: Struct<BRLuauTerrainStyle> @0, bNewValue: Bool @10)`

## BRLuauTransactionLibrary

- `Execute(Self: Struct<BRLuauTransaction> @0, Player: Object<BRPlayerState> @30, ReturnValue: Struct<BrickTransactionReport> @38)`
- `RecordApplyTerrain(Self: Struct<BRLuauTransaction> @0, Editor: Struct<BRLuauTerrainEditor> @30, Center: Struct<Vector> @C0, World: Object<World> @D8, Normal: Struct<Vector> @E0, Terrain: Object<BRTerrainBase> @F8, ReturnValue: Bool @100)`
- `RecordAttach(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, Type: Object<BCSComponentTypeBase> @38)`
- `RecordAttachRailFollower(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, bAttached: Bool @34)`
- `RecordConnect(Self: Struct<BRLuauTransaction> @0, SourceId: Struct<BrickPersistentHandle> @30, Output: Struct<BRLuauPortRef> @34, TargetId: Struct<BrickPersistentHandle> @3C, Input: Struct<BRLuauPortRef> @40)`
- `RecordConnectJoint(Self: Struct<BRLuauTransaction> @0, JointId: Struct<BrickPersistentHandle> @30, EntityId: Struct<BREntityPersistentHandle> @34, Attach: Struct<Transform> @38)`
- `RecordDelete(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30)`
- `RecordDeleteEntity(Self: Struct<BRLuauTransaction> @0, ID: Struct<BREntityPersistentHandle> @30)`
- `RecordDetach(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, Type: Object<BCSComponentTypeBase> @38)`
- `RecordDisconnect(Self: Struct<BRLuauTransaction> @0, SourceId: Struct<BrickPersistentHandle> @30, Output: Struct<BRLuauPortRef> @34, TargetId: Struct<BrickPersistentHandle> @3C, Input: Struct<BRLuauPortRef> @40)`
- `RecordDisconnectJoint(Self: Struct<BRLuauTransaction> @0, JointId: Struct<BrickPersistentHandle> @30, EntityId: Struct<BREntityPersistentHandle> @34)`
- `RecordMove(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewPosition: Struct<IntVector> @34, NewOrientation: Enum<EBrickOrientation> @40)`
- `RecordMoveEntity(Self: Struct<BRLuauTransaction> @0, ID: Struct<BREntityPersistentHandle> @30, NewTransform: Struct<Transform> @38)`
- `RecordPlace(Self: Struct<BRLuauTransaction> @0, Builder: Struct<BRLuauBuilder> @30, Position: Struct<IntVector> @68, Orientation: Enum<EBrickOrientation> @74, World: Object<World> @78, GridId: Struct<BREntityPersistentHandle> @80, ReturnValue: Struct<BrickPersistentHandle> @84)`
- `RecordPlaceEntity(Self: Struct<BRLuauTransaction> @0, World: Object<World> @30, Type: Class @38, Transform: Struct<Transform> @40, bFrozen: Bool @A0, OwnerId: Int @A4, Colors: Array @A8, ReturnValue: Struct<BREntityPersistentHandle> @B8)`
- `RecordPlacePrefab(Self: Struct<BRLuauTransaction> @0, Prefab: Struct<BRBundlePathRef> @30, Position: Struct<IntVector> @40, World: Object<World> @50, Orientation: Enum<EBrickOrientation> @58, GridId: Struct<BREntityPersistentHandle> @5C, bTakeFromInventory: Bool @60, bPreserveOwnership: Bool @61, ReturnValue: Bool @62)`
- `RecordReorient(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewOrientation: Enum<EBrickOrientation> @34)`
- `RecordResize(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewSize: Struct<IntVector> @34, NewPosition: Struct<IntVector> @40)`
- `RecordRestore(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, Builder: Struct<BRLuauBuilder> @34, Position: Struct<IntVector> @6C, Orientation: Enum<EBrickOrientation> @78, World: Object<World> @80, GridId: Struct<BREntityPersistentHandle> @88)`
- `RecordSet(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, Port: Struct<BRLuauPortRef> @34, Value: Struct<WireValue> @40)`
- `RecordSetCollision(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewChannels: Enum<EBrickCollisionChannels> @34)`
- `RecordSetColor(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewColor: Struct<Color> @34)`
- `RecordSetColorAndMaterial(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewColor: Struct<Color> @34, NewMaterial: Enum<EBrickMaterial> @38, NewMaterialAlpha: Int @3C, World: Object<World> @40)`
- `RecordSetEntityColor(Self: Struct<BRLuauTransaction> @0, ID: Struct<BREntityPersistentHandle> @30, Slot: Int @34, NewColor: Struct<Color> @38)`
- `RecordSetFrozen(Self: Struct<BRLuauTransaction> @0, ID: Struct<BREntityPersistentHandle> @30, bFrozen: Bool @34)`
- `RecordSetIndestructible(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, bNewIndestructible: Bool @34)`
- `RecordSetMaterial(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewMaterial: Enum<EBrickMaterial> @34, NewMaterialAlpha: Int @38, World: Object<World> @40)`
- `RecordSetOwner(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, NewOwner: Object<BRPlayerState> @38, World: Object<World> @40)`
- `RecordSetVisibility(Self: Struct<BRLuauTransaction> @0, ID: Struct<BrickPersistentHandle> @30, bNewVisible: Bool @34)`
- `Redo(Self: Object<BRPlayerState> @0, ReturnValue: Bool @8)`
- `Undo(Self: Object<BRPlayerState> @0, ReturnValue: Bool @8)`

## BRLuauWorldLibrary

- `GetBrickOwner(OwnerId: Int @0, OutOwner: Struct<BRLuauBrickOwner> @8, World: Object<World> @38, ReturnValue: Bool @40)`
- `GetCharacterCount(World: Object<World> @0, ReturnValue: Int @8)`
- `GetCharacters(World: Object<World> @0, ReturnValue: Array @8)`
- `GetEntities(World: Object<World> @0, ReturnValue: Array @8)`
- `GetEntityCount(World: Object<World> @0, ReturnValue: Int @8)`
- `GetGlobalGrid(World: Object<World> @0, ReturnValue: Object<BrickGridActor> @8)`
- `GetGridCount(World: Object<World> @0, ReturnValue: Int @8)`
- `GetGrids(World: Object<World> @0, ReturnValue: Array @8)`
- `GetMaxPlayers(World: Object<World> @0, ReturnValue: Int @8)`
- `GetPlayerCount(World: Object<World> @0, ReturnValue: Int @8)`
- `GetPlayers(World: Object<World> @0, ReturnValue: Array @8)`
- `GetServerDescription(World: Object<World> @0, ReturnValue: Struct<WireString> @8)`
- `GetServerName(World: Object<World> @0, ReturnValue: Struct<WireString> @8)`
- `GetUptime(World: Object<World> @0, ReturnValue: Double @8)`
- `OverlapBox(Center: Struct<Vector> @0, Extent: Struct<Vector> @18, World: Object<World> @30, Channel: Enum<EBRLuauTraceChannel> @38, Targets: Enum<EBRLuauTraceTargets> @3C, bComplex: Bool @40, bBuildCollision: Bool @41, ReturnValue: Array @48)`
- `OverlapSphere(Center: Struct<Vector> @0, Radius: Double @18, World: Object<World> @20, Channel: Enum<EBRLuauTraceChannel> @28, Targets: Enum<EBRLuauTraceTargets> @2C, bComplex: Bool @30, bBuildCollision: Bool @31, ReturnValue: Array @38)`
- `Raycast(Origin: Struct<Vector> @0, Direction: Struct<Vector> @18, OutHit: Struct<BRLuauTraceHit> @30, World: Object<World> @80, MaxDistance: Double @88, Channel: Enum<EBRLuauTraceChannel> @90, Targets: Enum<EBRLuauTraceTargets> @94, bComplex: Bool @98, bBuildCollision: Bool @99, ReturnValue: Bool @9A)`
- `SpawnBot(World: Object<World> @0, Transform: Struct<Transform> @8, AiType: Class @68, Team: Object<BRGameModeTeam> @70, ReturnValue: Object<BRCharacter> @78)`
- `SpawnEntity(World: Object<World> @0, Type: Class @8, Transform: Struct<Transform> @10, bFrozen: Bool @70, OwnerId: Int @74, Colors: Array @78, ReturnValue: Object<Actor> @88)`
- `Sweep(Origin: Struct<Vector> @0, Direction: Struct<Vector> @18, Radius: Double @30, OutHit: Struct<BRLuauTraceHit> @38, World: Object<World> @88, MaxDistance: Double @90, Channel: Enum<EBRLuauTraceChannel> @98, Targets: Enum<EBRLuauTraceTargets> @9C, bComplex: Bool @A0, bBuildCollision: Bool @A1, ReturnValue: Bool @A2)`

## BRPermissionsManager

- `CreateOrGetPermissionsRole(RoleName: Str @0, RoleNameToCreateAfter: Str @10, ReturnValue: Object<BRPermissionsRole> @20)`
- `DestroyPermissionsRole(RoleName: Str @0, ReturnValue: Bool @10)`
- `Get(WorldContext: Object<Object> @0, ReturnValue: Object<BRPermissionsManager> @8)`
- `GetAllPermissionsRoles(ReturnValue: Array @0)`
- `GetCustomPermissionsRoles(ReturnValue: Array @0)`
- `GetDefaultPermissionsRole(ReturnValue: Object<BRPermissionsRole> @0)`
- `GetOwnerPermissionsRole(ReturnValue: Object<BRPermissionsRole> @0)`
- `GetPermissionsRole(RoleName: Str @0, ReturnValue: Object<BRPermissionsRole> @10)`
- `HandleRoleListChanged()`
- `HandleUpdated()`
- `LoadJSON(Path: Str @0, LegacyPath: Str @10)`
- `ReorderPermissionsRoles(RoleId: Str @0, RoleIdToPutAfter: Str @10, ReturnValue: Bool @20)`
- `SaveJSON(Path: Str @0)`

## BRPlayerController

- `CheckBrickPermission(Brick: Struct<BrickHandle> @0, Permission: Struct<GameplayTag> @8, NoPermissionMessage: Text @10, NoTrustMessage: Text @20, bMessageUnreliable: Bool @30, ReturnValue: Bool @31)`
- `CheckEntityPermission(Entity: Object<Actor> @0, Permission: Struct<GameplayTag> @8, NoPermissionMessage: Text @10, NoTrustMessage: Text @20, bMessageUnreliable: Bool @30, ReturnValue: Bool @31)`
- `CheckPermission(Permission: Struct<GameplayTag> @0, NoPermissionMessage: Text @8, bMessageUnreliable: Bool @18, ReturnValue: Bool @19)`
- `ClearCheckPoint()`
- `DoRedo(bButtonPressed: Bool @0)`
- `DoUndo(bButtonPressed: Bool @0)`
- `GetActorsThisControllerCanSpectate(ReturnValue: Array @0)`
- `GetBRPlayerInput(ReturnValue: Object<BRPlayerInput> @0)`
- `GetBRPlayerState(ReturnValue: Object<BRPlayerState> @0)`
- `GetCannotRespawn(ReturnValue: Bool @0)`
- `GetCheckPoint(ReturnValue: Struct<BrickHandle> @0)`
- `GetDirectGamepadBindingNames(InputName: Name @0, ReturnValue: Array @8)`
- `GetFreezeCamera(ReturnValue: Bool @0)`
- `GetGameTypeAddedComponent(Index: Int @0, ReturnValue: Object<ActorComponent> @8)`
- `GetGravityRelativeRotation(Rotation: Struct<Rotator> @0, GravityDirection: Struct<Vector> @18, ReturnValue: Struct<Rotator> @30)`
- `GetGravityWorldRotation(Rotation: Struct<Rotator> @0, GravityDirection: Struct<Vector> @18, ReturnValue: Struct<Rotator> @30)`
- `GetIsSpectator(ReturnValue: Bool @0)`
- `GetSubscribedBrick(ReturnValue: Struct<BrickHandle> @0)`
- `GetZoomLevel(ReturnValue: Float @0)`
- `HandlePossessedPawnTakePointDamage(DamagedActor: Object<Actor> @0, Damage: Float @8, InstigatedBy: Object<Controller> @10, HitLocation: Struct<Vector> @18, HitComponent: Object<PrimitiveComponent> @30, BoneName: Name @38, ShotFromDirection: Struct<Vector> @40, DamageType: Object<DamageType> @58, DamageCauser: Object<Actor> @60)`
- `HandlePossessedPawnTakeRadialDamage(DamagedActor: Object<Actor> @0, Damage: Float @8, DamageType: Object<DamageType> @10, Origin: Struct<Vector> @18, HitInfo: Struct<HitResult> @30, InstigatedBy: Object<Controller> @120, DamageCauser: Object<Actor> @128)`
- `HandleWireMessageBoxAccepted()`
- `HandleWireMessageBoxDeclined()`
- `HasLivingCharacter(ReturnValue: Bool @0)`
- `IsActuallyTrustedBy(OtherUserId: Struct<BRGuid> @0, bForSharedObject: Bool @10, bCanEditPublic: Bool @11, ReturnValue: Bool @12)`
- `IsTrustedBy(OtherUserId: Struct<BRGuid> @0, bForSharedObject: Bool @10, ReturnValue: Bool @11)`
- `IsTrustedByEveryone(ReturnValue: Bool @0)`
- `IsUsingGamepad(ReturnValue: Bool @0)`
- `IsZooming(ReturnValue: Bool @0)`
- `JoinGameModeTeam(TeamId: Int @0, bRespawn: Bool @4, bMessage: Bool @5)`
- `LocalInstigatedAccumulatedDamage(Damage: Float @0, bContainsHeadshot: Bool @4, bContainsKill: Bool @5, bContainsBlocked: Bool @6)`
- `LocalReceivedAccumulatedDamage(Damage: Float @0, bContainsHeadshot: Bool @4, Direction: Struct<Vector> @8)`
- `NotifyCameraEnterWater()`
- `NotifyCameraExitWater()`
- `OnClearSelectionPressed()`
- `OnFreeMousePressed()`
- `OnGamepadKeyPressed(Key: Struct<Key> @0)`
- `OnGamepadKeyReleased(Key: Struct<Key> @0)`
- `OnHideHUDPressed()`
- `OnPasteSelectionPressed()`
- `OnPasteWithOwnershipPressed()`
- `OnRedoPressed()`
- `OnRedoReleased()`
- `OnSpectatorStateChange(bIsSpectator: Bool @0)`
- `OnToggleBuilderModePressed()`
- `OnUndoPressed()`
- `OnUndoReleased()`
- `ReachGoalPoint(Goalpoint: Struct<BrickHandle> @0)`
- `RequestServerSaveWorld_BP(Params: Struct<BRWorldSaveParams> @0)`
- `RestartPlayer(bRemoveOldCharacter: Bool @0)`
- `ServerAddOneToInventory(Template: Struct<BRInventoryEntryTemplate> @0)`
- `ServerAddSubscribedBricks(BricksToAdd: Array @0)`
- `ServerAddToInventory(Template: Struct<BRInventoryEntryTemplate> @0, bQuickbar: Bool @1B0, bSelectNewEntry: Bool @1B1)`
- `ServerAdminAction_BanPlayer(VictimId: Struct<BRGuid> @0, Expiry: Struct<DateTime> @10, Reason: Str @18, bErrorsAsDialog: Bool @28)`
- `ServerAdminAction_ClearObjects(VictimId: Struct<BRGuid> @0, bClearGlobalBricks: Bool @10, bOnlyLooseEntities: Bool @11, OriginFilter: Struct<Vector> @18, MinDistance: Float @30)`
- `ServerAdminAction_FreezeObjects(VictimId: Struct<BRGuid> @0, bOnlyLooseEntities: Bool @10, OriginFilter: Struct<Vector> @18, MinDistance: Float @30)`
- `ServerAdminAction_KickPlayer(VictimId: Struct<BRGuid> @0, Reason: Str @10)`
- `ServerAdminAction_KillAllBots()`
- `ServerAdminAction_Teleport(From: Object<BRPlayerState> @0, To: Object<BRPlayerState> @8)`
- `ServerClearInventorySlot(Slot: Int @0)`
- `ServerClearInventoryTempSlot()`
- `ServerClearSelection()`
- `ServerClearSkinForBotSpawner(TargetBrick: Struct<BrickHandle> @0)`
- `ServerClickInventorySlot(Slot: Int @0, Click: Enum<EBRInventoryClick> @4)`
- `ServerContentReloadReady(Revision: UInt32 @0, bSuccess: Bool @4, Error: Str @8)`
- `ServerDeleteInventoryCursor(bWholeStack: Bool @0)`
- `ServerDropHeld(bWholeStack: Bool @0)`
- `ServerDropInventoryCursor(bWholeStack: Bool @0)`
- `ServerDropInventorySlot(Slot: Int @0, bWholeStack: Bool @4)`
- `ServerDropWeaponResource(Resource: Object<BRWeaponResource> @0, Amount: Int @8)`
- `ServerGatherInventoryToCursor()`
- `ServerJoinGameModeTeam(TeamId: Int @0)`
- `ServerNotifyTrustLevelChange(OtherUserId: Struct<BRGuid> @0, bTrusted: Bool @10)`
- `ServerPastePrefab(Hash: Struct<BRPrefabHash> @0, bWithOwnership: Bool @20, bInTemp: Bool @21, PasteInfo: Struct<BRPrefabDetachedPasteInfo> @28)`
- `ServerPastePrefabToSlot(Hash: Struct<BRPrefabHash> @0, Slot: Int @20, PasteInfo: Struct<BRPrefabDetachedPasteInfo> @28)`
- `ServerPickGroup(Template: Struct<BRInventoryEntryTemplate> @0, AssemblyId: UInt32 @1B0, bQuickbar: Bool @1B4)`
- `ServerPushChatMessage(ChatMessage: Str @0)`
- `ServerQuickMoveInventorySlot(Slot: Int @0)`
- `ServerReleaseInventoryDrag(TargetSlot: Int @0, OriginSlot: Int @4)`
- `ServerRemoveSubscribedBricks(BricksToRemove: Array @0)`
- `ServerRequestContentReload()`
- `ServerRequestInviteCode(bGenerateNew: Bool @0)`
- `ServerRequestJoinGameModeTeam(TeamId: Int @0)`
- `ServerResizeInventoryStack(Slot: Int @0, HalfSize: Struct<IntVector> @4)`
- `ServerReturnInventoryCursor()`
- `ServerSetInventorySlot(Slot: Int @0, Template: Struct<BRInventoryEntryTemplate> @8)`
- `ServerSetInventoryTempSlot(Template: Struct<BRInventoryEntryTemplate> @0)`
- `ServerSetSkinForBotSpawner(TargetBrick: Struct<BrickHandle> @0)`
- `ServerSetSubscribedBricks(NewSubscribedBricks: Array @0)`
- `ServerSetTyping(bTyping: Bool @0)`
- `ServerSortInventory()`
- `ServerSwapInventorySlots(SlotA: Int @0, SlotB: Int @4)`
- `ServerToggleBuilderMode(SpectatorSpawnLocation: Struct<Vector_NetQuantize> @0, SpectatorSpawnRotation: Struct<Rotator> @18, bHasSpectatorSpawn: Bool @30)`
- `ServerTravelToEnvironment(Environment: Str @0, GameMode: Struct<BRGameModeChoice> @10)`
- `ServerUpdateBrickSubscription(NewSubscribedBrickHandle: Struct<BrickHandle> @0)`
- `ServerWireMessageBoxAnswered(RequestId: UInt32 @0, bAccepted: Bool @4, Text: Str @8)`
- `ServerWireMessageBoxFailedToOpen(RequestId: UInt32 @0)`
- `SetCannotRespawn(bNewCannotRespawn: Bool @0)`
- `SetCheckPoint(CheckPoint: Struct<BrickHandle> @0)`
- `SetFreezeCamera(bFreeze: Bool @0)`
- `SetGlobalTrust(OtherUserId: Struct<BRGuid> @0, bTrusted: Bool @10)`
- `SetIsSpectator(bIsSpectator: Bool @0)`
- `SetLoadingIconEnabled(bEnabled: Bool @0)`
- `SetLoadingIconStatus(Text: Text @0, ProgressBar: Bool @10, Progress: Float @14)`
- `SetSpectatorTarget(Actor: Object<Actor> @0)`
- `TrustsUserOnServer(OtherUserId: Struct<BRGuid> @0, ReturnValue: Bool @10)`
- `UpdateZoomState()`

## BRPlayerState

- `AddTrackedProjectile(Projectile: Object<BRWeaponProjectile> @0)`
- `ClearRoles()`
- `CountBricksAndComponents(OutNumBricks: Int @0, OutNumComponents: Int @4)`
- `DestroyTrackedProjectiles_BothSides()`
- `GetChatNameColor(ReturnValue: Struct<Color> @0)`
- `GetChatNameColorFor(OtherPlayer: Object<BRPlayerState> @0, ReturnValue: Struct<Color> @8)`
- `GetCustomPermissionsRoles(ReturnValue: Array @0)`
- `GetDefaultRoleColor(ReturnValue: Struct<Color> @0)`
- `GetGameModeTeamFor(OtherPlayer: Object<BRPlayerState> @0, ReturnValue: Object<BRGameModeTeam> @8)`
- `GetHUDNameColor(ReturnValue: Struct<Color> @0)`
- `GetHasChatNameColor(ReturnValue: Bool @0)`
- `GetHasRole(PermissionsRoleIn: Str @0, ReturnValue: Bool @10)`
- `GetHighestRole(ReturnValue: Object<BRPermissionsRole> @0)`
- `GetHighestRoleColor(ReturnValue: Struct<Color> @0)`
- `GetIsOwner(ReturnValue: Bool @0)`
- `GetLeaderboardValue(ValueName: Struct<WireString> @0, ReturnValue: Int64 @10)`
- `GetOwnerBRPlayerController(ReturnValue: Object<BRPlayerController> @0)`
- `GetPlacerTool(ReturnValue: Object<BRTool_Placer> @0)`
- `GetRoles(ReturnValue: Array @0)`
- `GetRolesExcludingDefault(ReturnValue: Array @0)`
- `GetToolByClass(ToolClass: Class @0, ReturnValue: Object<BRToolBase> @8)`
- `GetToolInventoryEntry(Slot: Int @0, ReturnValue: Struct<BRInventoryEntry> @8)`
- `GetToolsInventory(ReturnValue: Object<BRInventoryComponent> @0)`
- `GetUserId(ReturnValue: Struct<BRGuid> @0)`
- `GetUserName(ReturnValue: Str @0)`
- `HasAnyRoles(ReturnValue: Bool @0)`
- `HasLivingCharacter(ReturnValue: Bool @0)`
- `HasPermission(Permission: Struct<GameplayTag> @0, ReturnValue: Bool @8)`
- `HasRolePermission(Permission: Struct<GameplayTag> @0, ReturnValue: Bool @8)`
- `HasToolInventoryEntry(Slot: Int @0, ReturnValue: Bool @4)`
- `IncLeaderboardValue(ValueName: Struct<WireString> @0, Value: Int64 @10)`
- `OnRep_BuilderMode()`
- `OnRep_CustomPermissionsRoles()`
- `OnRep_LeaderboardData()`
- `OnRep_Team()`
- `RemoveTrackedProjectile(Projectile: Object<BRWeaponProjectile> @0)`
- `ResetLeaderboardValues()`
- `ServerSetColorSelectionState(SelectionState: Struct<BRColorSelectionState> @0)`
- `SetColorSelectionState(SelectionState: Struct<BRColorSelectionState> @0)`
- `SetHasRole(RoleId: Str @0, Has: Bool @10)`
- `SetHasRoles(RoleIds: Array @0)`
- `SetLeaderboardValue(ValueName: Struct<WireString> @0, Value: Int64 @10)`
