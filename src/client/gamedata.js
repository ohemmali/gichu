/**
 * Stores all gameplay data. Gets serialized for reading and writing.
 *
 * Note a lot of the game data is stored per table rather than per player.
 * Which is a bit of a hassle to look up, but this is so players can move
 * around, disconnect, change names etc. while still maintaining the game state.
 */
(function() {
Gichu.GameData = class {
  state_ordinal = null;
  table_name = null;
  shuffle_seed = null;   // If this is set the next game will use this to generate the hand.
  past_shuffle_seed = null;   // Last shuffle seed used.
  table_players = null;  // Map from table name to player. Undefined if empty.
  player_tables = null;  // Map from player to table name.
	player_queue = null;   // Map for player to table name, for queued rotation.
  player_tables_last = null;  // Map from player to table name.
	player_icons = null;   // Map from player to image URL.
  ready_tables = null;   // For starting the game.
  ready_trades = null;   // For trading cards.
  tichu = null;          // Tichu calls.
  grand_tichu = null;    // Grand calls.
  picked_up = null;      // Picked up last 6 cards.
  game_stage = null;     // See SF.GAME_STAGE_* for the stages.
  cards = null;          // Array of cards array per table.
  taken_cards = null;    // Array of cards array per table.
  orig_cards = null;     // Historical copy of the starting cards.
  orig_cards_resolved = null;     // Historical copy of the starting cards after passing.
  passed_cards = null;   // List of passes for each table.
  orig_passed_cards = null;  // Historical copy of passed cards.
  active_table = null;
  event_message = null;  // Format: {large: "asdf", image: "IMAGE_DRAGON", small: "something else"}.
  score = null;          // Running score for each of the 4 tables.
  score_history = null;  // Running score for each of the 4 tables.
  // List of current trick details, if any.
  // Format: array of {table: , cards: [], shape: , <optional value:, length:>}
  trick = null;
  trick_history =
      null;  // Array of historical tricks (trick format). Most recent at end.
  num_passes = null;  // Number of players that have passed.
  first_out = null;
  wish = null;
	dragon_owner = null;  // Table that took the dragon.
	see_all = null;       // Players spectating all cards.
	table_to_give_dragon = null;  // Table number that will give the dragon away.
	ready_to_give_dragon = false;  // It's time to give the dragon away.
	undoing = false;      // Game state is being undone.
	fresh_cards = false;  // New cards have been dealt.

  constructor() {
    // Just game setup. Hand start will reset a lot of variables.
    this.state_ordinal = 0;
    this.game_stage = SF.GAME_STAGE_GATHER;
    this.table_players = {};
    this.player_tables = {};
    this.player_queue = {};
		this.player_icons = {};
    this.player_tables_last = {};
    this.trick_history = [];
		this.score_history = [];
    this.score = [0, 0, 0, 0];
    this.ready_tables = [false, false, false, false];
    this.picked_up = [false, false, false, false];
		this.see_all = {};
  }
};
})();
