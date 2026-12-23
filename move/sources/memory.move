/// A player's pointer to their fighting memory on Walrus, and their arcade record.
/// The memory itself (combat counts only) is a public Walrus blob; this object says which blob is the latest.
module lofi_thawed::memory;

use std::string::String;
use sui::event;

const EBadBlobId: u64 = 0;
/// A Walrus blob id in URL-safe base64 is always 43 characters.
const BLOB_ID_LENGTH: u64 = 43;

public struct PlayerMemoryRef has key {
    id: UID,
    blob_id: String,
    saves: u64,
    clears: u64,
    best_clear_seconds: u64,
}

public struct MemorySaved has copy, drop { player: address, blob_id: String, saves: u64 }
public struct ArcadeCleared has copy, drop { player: address, seconds: u64, clears: u64 }

/// First save: make the pointer and give it to the player.
entry fun create(blob_id: String, ctx: &mut TxContext) {
    assert!(blob_id.length() == BLOB_ID_LENGTH, EBadBlobId);
    event::emit(MemorySaved { player: ctx.sender(), blob_id, saves: 1 });
    transfer::transfer(
        PlayerMemoryRef { id: object::new(ctx), blob_id, saves: 1, clears: 0, best_clear_seconds: 0 },
        ctx.sender(),
    );
}

/// Later saves: point at the new blob. Only the owner can pass their own object.
entry fun update(self: &mut PlayerMemoryRef, blob_id: String, ctx: &TxContext) {
    assert!(blob_id.length() == BLOB_ID_LENGTH, EBadBlobId);
    self.blob_id = blob_id;
    self.saves = self.saves + 1;
    event::emit(MemorySaved { player: ctx.sender(), blob_id, saves: self.saves });
}

/// Record a finished arcade run. The time is the player's own claim: a keepsake, not a ranked score.
entry fun record_clear(self: &mut PlayerMemoryRef, seconds: u64, ctx: &TxContext) {
    self.clears = self.clears + 1;
    if (self.best_clear_seconds == 0 || seconds < self.best_clear_seconds) self.best_clear_seconds = seconds;
    event::emit(ArcadeCleared { player: ctx.sender(), seconds, clears: self.clears });
}

public fun blob_id(self: &PlayerMemoryRef): String { self.blob_id }
public fun saves(self: &PlayerMemoryRef): u64 { self.saves }
public fun clears(self: &PlayerMemoryRef): u64 { self.clears }
public fun best_clear_seconds(self: &PlayerMemoryRef): u64 { self.best_clear_seconds }
