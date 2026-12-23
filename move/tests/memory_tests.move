#[test_only]
module lofi_thawed::memory_tests;

use lofi_thawed::memory::{Self, PlayerMemoryRef};
use sui::{event, test_scenario as ts};

const PLAYER: address = @0xA11CE;
const STRANGER: address = @0xB0B;

fun blob(): std::string::String { b"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA".to_string() }
fun other(): std::string::String { b"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB".to_string() }

#[test]
fun a_player_gets_a_pointer_and_moves_it() {
    let mut s = ts::begin(PLAYER);
    memory::create(blob(), s.ctx());
    s.next_tx(PLAYER);
    let mut m = s.take_from_sender<PlayerMemoryRef>();
    assert!(m.blob_id() == blob() && m.saves() == 1 && m.clears() == 0);
    memory::update(&mut m, other(), s.ctx());
    assert!(m.blob_id() == other() && m.saves() == 2);
    assert!(event::events_by_type<memory::MemorySaved>().length() == 1);
    s.return_to_sender(m);
    s.end();
}

#[test]
fun only_the_best_clear_time_stays() {
    let mut s = ts::begin(PLAYER);
    memory::create(blob(), s.ctx());
    s.next_tx(PLAYER);
    let mut m = s.take_from_sender<PlayerMemoryRef>();
    memory::record_clear(&mut m, 400, s.ctx());
    memory::record_clear(&mut m, 300, s.ctx());
    memory::record_clear(&mut m, 350, s.ctx());
    assert!(m.clears() == 3 && m.best_clear_seconds() == 300);
    s.return_to_sender(m);
    s.end();
}

#[test]
fun a_stranger_holds_nothing() {
    let mut s = ts::begin(PLAYER);
    memory::create(blob(), s.ctx());
    s.next_tx(STRANGER);
    assert!(!s.has_most_recent_for_sender<PlayerMemoryRef>());
    s.end();
}

#[test, expected_failure(abort_code = memory::EBadBlobId)]
fun a_short_blob_id_is_refused() {
    let mut s = ts::begin(PLAYER);
    memory::create(b"short".to_string(), s.ctx());
    s.end();
}

#[test, expected_failure(abort_code = memory::EBadBlobId)]
fun a_long_blob_id_is_refused_on_update() {
    let mut s = ts::begin(PLAYER);
    memory::create(blob(), s.ctx());
    s.next_tx(PLAYER);
    let mut m = s.take_from_sender<PlayerMemoryRef>();
    memory::update(&mut m, b"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB".to_string(), s.ctx());
    abort 99
}
