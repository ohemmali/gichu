/*
 * Main game tier.
 *
 */
(function() {

HAND_NOT_ENDED = 1;
HAND_END_NORMAL = 2;
HAND_END_ONE_TWO = 3;

Gichu.TableTier = class {
	network_debug = false;
  socket = null;  // Server communication.
  player_name = null;
  // uid: null,
  renderer = null;
  botcontext = null;
  midcontext = null;
  topcontext = null;
  player_icons = null;
  card_icons = null;
  empty_icons = null;  // Empty tables.
  trade_icons = null;
  shutting_down = false;
  // Temporary client state.
  selected_cards = null;
  passed_cards = null;
  cards_trading = 0;
  // UI dialogs + selections for special cards.
  choose_one = false;
  choose_phoenix = false;
  choose_dragon = false;
  choice_one = null;
  choice_phoenix = null;
  choice_dragon = null;
  choice_trigger_play = false;  // Choice should lead into immediate play.
  legal_play_cards = null;
  disable_checks = false;  // For debug / bug override.
  custom_sorting = false;
  force_selected_sort = null;  // Card being moved.
	last_event_message = null;  // For avoiding event replays.
	state_i_pushed = null;  // State sent from this client.
	prior_state_for_undo = null;  // Copy of the prior state.
	ai = null;  // If this is a bot player, the AI that controls this player.
	sound_volume = 0.7;

  constructor() {
    this.botcontext = SC.layer0;
    this.midcontext = SC.layer1;
    this.topcontext = SC.layer2;

    this.player_icons = {};
    this.empty_icons = {};
    this.card_icons = [];
    this.trade_icons = [];
    this.selected_cards = {};
    this.passed_cards = {};
    this.last_event_message = null;  // Avoid duplicates without changing state.

    for (let i = -1; i < 4; i++) {
      this.empty_icons['empty' + i] =
          new Gichu.IconPlayer(this, this.midcontext, /*name*/ undefined, i);
    }

    // URL parameters.
    let params = {};
    var parts = window.location.href.replace(
        /[?&]+([^=&]+)=([^&]*)/gi, function(m, key, value) {
          params[key] = decodeURIComponent(value);
        });
		let table_name = params['table'];
		if (table_name.charAt(0) === "/") {
			table_name = table_name.substring(1);
		}
		if (table_name.length > 14) {
			// Name won't fit on the cards.
			table_name = table_name.substring(0, 14);
		}
		S$.table_card_name = table_name;
		let password = params['password'];
		if (password) {
			table_name += password;
		}
    S$.table_name = table_name;
		SU.buildImages();
    if (!S$.table_name) {
      alert('No table specified. Use "?table=asdf" in the URL.');
      return;
    }
    let name_override = params['name'];
    if (name_override) {
			if (name_override.endsWith("bot")) {
				name_override = 'name_error';
			} 
      this.player_name = name_override;
    }
		let bot_override = params['bot'];
		if (bot_override) {
			this.player_name = SF.SYMBOL_BOT+bot_override;
			this.ai = new Gichu.AI(this);
		}

    this.LoadPlayerName();
    this.LoadPlayerIcon();
		
    SG.sound_volume = localStorage.sound_volume;
		if (!SG.sound_volume || !(SG.sound_volume >= 0 && SG.sound_volume < 1)) {
			SG.sound_volume = 0.7;
		}

    // This comes after the table and player name.
    this.RegisterCommunication();
  }
  activate() {
    // this.uid = window.performance.now();

    SG.activeTier = this;
    this.renderer = new Gichu.TableRenderer(this);

    this.player_icons[this.player_name] =
        new Gichu.IconPlayer(this, this.midcontext, this.player_name);

    this.renderer.FullRedraw();

    S$.player_tables[this.player_name] = -1;
    S$$ = SU.Clone(S$);
    // Sync up if anyone is out there.
    this.PushState();

    // Optional test / debug.
    new Gichu.TestPage(this).StartupTest();
  }

  LoadPlayerName() {
    if (!this.player_name) {
      this.player_name = localStorage.player_name;
    }
    if (!this.player_name) {
      this.RequestName();
    }
  }
  RequestName() {
    this.player_name =
        prompt('Welcome to Gichu! Please enter a unique player name:', '');
    if (!this.player_name) {  // User hit 'cancel' on the prompt.
      this.player_name = 'Anon' + Math.floor(Math.random() * 10000);
    }
    localStorage.player_name = this.player_name;
  }

  LoadPlayerIcon() {
    if (!S$.player_icons[this.player_name]) {
      S$.player_icons[this.player_name] = localStorage.player_icon;
			if (S$$.player_icons) {				
	      S$$.player_icons[this.player_name] = localStorage.player_icon;
			}
    }
  }
  RequestIcon() {
    S$.player_icons[this.player_name] =
        prompt('Enter an image URL for player icon, or empty (can be relative like "/media/dog.png"):', '');
    localStorage.player_icon = S$.player_icons[this.player_name];
    S$$.player_icons[this.player_name] = S$.player_icons[this.player_name];
  }	

  ShowOptions() {
    SU.PushTier(new Gichu.OptionsRenderer(this));
  }

  ShowScores() {
    SU.PushTier(new Gichu.ScoreRenderer(this));
  }

  handleUpdate(deltaTime, menux, movey) {
    // No-op.
  }

  handleKey(key) {
    switch (key) {
      case Gichu.Key.C:
				this.ClearPinned();
        break;
      case Gichu.Key.X:
        if (this.CanPass() || this.disable_checks) {
					this.ClearPinned();
          this.Pass();
				} else {
					SU.message('Invalid pass.');
				}
        break;
			//case Gichu.Key.TAB:
      case Gichu.Key.CTRL:
				//case Gichu.Key.COMMAND:			
        if (this.CanPass() || this.disable_checks) {
          this.Pass();
				} else {
					SU.message('Invalid pass.');
				}
        break;
      case Gichu.Key.SPACE:
				if (S$.game_stage === SF.GAME_STAGE_TRADE) {
					let table = S$.player_tables[this.player_name];
					if (table >= 0 && !S$.picked_up[table]) {
					  this.PickUpCards();
					} else {
						this.ToggleTradeCards();
					}
				} else if (S$.game_stage === SF.GAME_STAGE_PLAY) {
	        if (this.CanPlayerPlay() || this.disable_checks) {
	          this.Play();
					} else {
						SU.message('Invalid play.');
					}
				} else {
					this.ToggleTableReady();
				}
        break;
      case Gichu.Key.LEFT:
      case Gichu.Key.A:
        this.CustomSort(-1);
        break;
      case Gichu.Key.RIGHT:
      case Gichu.Key.D:
        this.CustomSort(1);
        break;
      case Gichu.Key.O:
        this.ShowOptions();
        break;
      case Gichu.Key.S:
        this.ShowScores();
        break;
      case Gichu.Key.V:
        this.renderer.table3d.ToggleSpectateView();
        break;
      case Gichu.Key.EQUAL:
        SU.PushTier(new Gichu.TestPage(this));
        break;
			case Gichu.Key.T:
				this.ToggleTichu();
				break;
			case Gichu.Key.G:
				this.ToggleGrand();
				break;
			case Gichu.Key.F:
				if (S$.game_stage === SF.GAME_STAGE_TRADE) {
					// Debug fill the cards.
					let cards = S$.cards[S$.player_tables[this.player_name]];
				  this.ToggleTradeCards([cards[0], cards[1], cards[2]]);
				}
				break;
			case Gichu.Key.SHIFTU:
				this.AttemptUndo2(/*confirmed=*/true);
				break;
      default:
        error('nokey', key);
    }
  }

  MouseMove(x, y) {
    this.force_selected_sort = null;
    this.renderer.DrawIcons();
  }

  HandleClick(x, y) {
    for (let obj in this.player_icons) {
      if (this.player_icons[obj].TryClick()) {
        this.PushState();
        // this.renderer.DrawIcons();
        return;
      }
    }
    for (let obj in this.empty_icons) {
      if (this.empty_icons[obj].TryClick()) {
        this.PushState();
        // this.renderer.DrawIcons();
        return;
      }
    }
    for (let i = this.card_icons.length - 1; i >= 0; i--) {
      if (this.card_icons[i].mouseIsOver()) {
        this.card_icons[i].DoClick();
        //this.renderer.DrawIcons();
				this.renderer.FullRedraw();  // For the clear pin button.
        return;
      }
    }
    for (let icon of this.trade_icons) {
      icon.TryTradeClick();
    }
    this.renderer.DrawIcons();
  }

  RegisterCommunication() {
    this.socket = io.connect('/');
    this.socket.emit('join', S$.table_name);
    // socket.emit('sendstate', {key1: "asdf", key2: "awe"});
    this.socket.on('receivestate', (message) => {
      this.ReceiveState(message);
    });
    this.socket.on('player_leave_event', (name) => {
      this.PlayerLeaveEvent(name);
    });
  }
	
	PlayerLeaveEvent(name) {
		if (!name) {
			return;
		}
		if (name == this.player_name) {
			// Got kicked. Disconnect this client if it's still active.
			this.socket.disconnect();
			this.socket.close();
			SU.rect(this.topcontext, 0, 0, SF.WIDTH, SF.HEIGHT, "#444");
			this.renderer = null;
	    SB.clear();
			SU.text(this.topcontext, "Removed From Room", SF.HALF_WIDTH+5, 305, '80pt sans-serif', "#000", 'center');
			SU.text(this.topcontext, "Removed From Room", SF.HALF_WIDTH, 300, '80pt sans-serif', "#FFF", 'center');
			SU.text(this.topcontext, "Reload to rejoin", SF.HALF_WIDTH, 500, '40pt sans-serif', "#FFF", 'center');
			return;
		}
		let table = S$$.player_tables[name];
		if (table >= 0) {
			delete S$$.table_players[table];
		}
		delete this.player_icons[name];
		delete S$$.player_tables[name];
		delete S$$.see_all[name];
    S$$.state_ordinal++;
		// Leave events are emitted by the server. Go
		// directly to receiving this state.
    this.ReceiveState(S$$);
	}

  PushState(skip_increment) {
		S$$.undoing = false;
    if (!skip_increment) {
      S$$.state_ordinal++;
    }
		if (this.network_debug) {
			error('PushState', SU.S(S$$));
		}
		this.renderer.ClearAlertTimer();		
		this.state_i_pushed = SU.Clone(S$$);
		//await new Promise(r => setTimeout(r, 4000));  // Mark function as async.
    this.socket.emit('sendstate', S$$, this.player_name);
		// Note the local state won't be updated until the server sends it back,
		// to make sure there's no concurrent conflicts.
  }

  // Returning from an overlay tier.
  CheckForRefresh() {
    this.renderer.FullRedraw();
  }

  ReceiveState(message) {
		let state_i_pushed = this.state_i_pushed;
		this.state_i_pushed = null;
		if (!message) {
			// Table not started. Sync up.
      this.PushState();
      return;
		}
		if (state_i_pushed) {
			// Check if the state we think we sent is the state we got.
			if (message.state_ordinal === state_i_pushed.state_ordinal
				&& SU.S(message) !== SU.S(state_i_pushed)) {
				// Nope. Someone else sent an earlier state.
        SU.message('State conflict. Try again.')
			}
			// Don't return here. Need to honor the accepted state.
		}
		
		if (message.player_tables[this.player_name] === undefined) {
			// Add this player to the room.
			let table = message.player_tables_last[this.player_name];
			if (table === undefined) {
				table = -1;
			}
	    S$$ = SU.Clone(message);
			S$$.player_tables[this.player_name] = table;
			S$$.table_players[table] = this.player_name;
			
			// Sort to make sure all clients have identitical data.		
			S$$.player_tables = SU.OrderKeys(S$$.player_tables);
      S$$.player_tables_last = SU.Clone(S$$.player_tables);
			if (S$.player_icons[this.player_name]) {
				S$$.player_icons[this.player_name] = S$.player_icons[this.player_name];
				S$$.player_icons = SU.OrderKeys(S$$.player_icons);
			}
			S$$.event_message = {sound: "SOUND_PASS", seed: this.player_name};
      this.PushState();
      return;
		}
		this.prior_state_for_undo = SU.Clone(S$);

		if (this.network_debug) {
			error('ReceiveNewState', SU.S(S$), '----- XXX -----',
    		SU.S(message));  // Debug.
		}
    let old_state = S$;
    S$ = message;
    S$$ = SU.Clone(message);
    if (message.event_message) {
      let textversion = SU.S(message.event_message);
      if (this.last_event_message === null ||
				textversion != this.last_event_message) {
        // Show the even message. Note this intentionally avoids changing the
        // state (to avoid sync issues).
        this.last_event_message = textversion;
        SU.ShowEventMessage(message.event_message, undefined, undefined, this);
      }
    }

		this.renderer.show_dragon_wait = false;
    this.ApplyStateChanges(old_state, S$);
		if (S$.undoing) {
      SU.message('Undone.');
		}
		S$$.fresh_cards = false;
		
		if (S$.ready_to_give_dragon) {
			if (S$.table_to_give_dragon === this.GetTableNum()) {
				this.AssignDragon();
			} else {
				// Wait for dragon to be given away.
				this.renderer.show_dragon_wait = true;
				this.renderer.ShowDragonWait();
			}
			return;
		}
		
		if (this.ai) {
			this.ai.HandleStateChange(old_state);
			return;
		}
		
		if (!S$.undoing) {
		  this.CheckAutoFold();
	  }
		if (this.IsActivePlayer() && old_state.active_table !== S$.active_table) {
			this.renderer.StartAlertTimer();
		}
  }

  // Conditionally apply changes from receiving updated state.
  ApplyStateChanges(old_state, new_state) {
    // Player icons.
		Gichu.IconPlayer.LoadIconImages(this, old_state, new_state);
		if (this.IsActivePlayer() && old_state.active_table !== new_state.active_table) {
			this.playSound(SF.SOUND_START_TURN)
		}
    for (let player in new_state.player_tables) {
      if (!this.player_icons[player]) {
        this.player_icons[player] =
            new Gichu.IconPlayer(this, this.midcontext, player);
				// Order by key.
				let ordered = {};
				let me = this;
        Object.keys(this.player_icons).sort().forEach(function(key) {
          ordered[key] = me.player_icons[key];
        });
				this.player_icons = ordered;
      }
    }
    for (let obj in this.player_icons) {
      if (new_state.player_tables[obj] === undefined) {
        delete this.player_icons[obj];
      }
    }
    for (let player in new_state.player_tables) {
      this.player_icons[player].CheckPlayerStateChange(old_state);
    }

    if (new_state.game_stage === SF.GAME_STAGE_TRADE &&
        old_state.game_stage !== SF.GAME_STAGE_TRADE) {
      // Set up card trading.
      this.trade_icons = [];
      for (let i = -1; i <= 1; i++) {
        let icon = new Gichu.IconCard(this, this.midcontext, SF.BLANK, i);
        let centerx = SF.HALF_WIDTH + i * 180;
				let centery = i === 0 ? SF.HEIGHT * 0.30 : SF.HEIGHT * 0.43;
        icon.SetXY(centerx, centery);
        this.trade_icons.push(icon);
      }
      this.ResetLocalChoices();
    }

    // Card icons.
    let table = new_state.player_tables[this.player_name];
    if (table >= 0) {
      if (new_state.game_stage === SF.GAME_STAGE_TRADE ||
          new_state.game_stage === SF.GAME_STAGE_PLAY) {
        let cards = new_state.cards[table];

        // if (new_state.active_table === table) {
        // Set the playable cards.
        let last_play = CardLogic.LastPlay(S$.trick);
        //if (S$.wish !== null) {
          this.legal_play_cards =
              CardLogic.LegalPlayCards(cards.slice(), last_play, S$.wish);
        //}
				/*
        if (S$.wish === null || this.legal_play_cards.size === 0) {
          // If the wish can't be satisfied (or no wish), allow regular plays.
          this.legal_play_cards = CardLogic.LegalPlayCards(
              cards.slice(), last_play, / *wish=* / null);
        }
				*/
        //} else {
        // Everything is playable.
        // this.legal_play_cards = null;
        //}

        if (new_state.fresh_cards || !this.card_icons || this.card_icons.length != cards.length ||
            old_state.picked_up[table] != new_state.picked_up[table] ||
            table != old_state.player_tables[this.player_name] ||
						old_state.ready_tables[table] != new_state.ready_tables[table]) {
          // Cards changed.
          this.card_icons = [];
          let allowed_cards = new_state.picked_up[table] ||
                  new_state.game_stage === SF.GAME_STAGE_PLAY ?
              SF.HAND_SIZE :
              SF.SMALL_HAND_SIZE;
          for (let i = 0; i < allowed_cards && i < cards.length; i++) {
            let card = cards[i];
            let icon = new Gichu.IconCard(this, this.midcontext, card);
            icon.SetPosition(this.card_icons.length, cards.length);
            this.card_icons.push(icon);
          }
          this.SortHand();
        }
      }
    }

    // Temporary states.
    this.selected_cards = {};
    this.passed_cards = {};

    this.renderer.FullRedraw();
  }

  ResetLocalChoices() {
    this.choose_one = false;
    this.choose_phoenix = false;
    this.choose_dragon = false;
    this.choice_one = null;
    this.choice_phoenix = null;
    this.choice_dragon = null;
    this.custom_sorting = false;
    // this.card_icons = [];
  }

  SetAllCoords() {
    for (let obj in this.empty_icons) {
      this.empty_icons[obj].SetCoords();
    }
		let print_count = 0;
    for (let obj in this.player_icons) {
      this.player_icons[obj].SetCoords(print_count);
			print_count++;
    }
  }

  GetTableNum() {
    return S$.player_tables[this.player_name];
  }

  ToggleTableReady() {
    S$$.ready_tables[this.GetTableNum()] = !S$.ready_tables[this.GetTableNum()];
    S$$.event_message = {sound: "SOUND_PASS", seed: new Date()};		
    this.CheckStartGame();
		this.CheckStartHand();
    this.PushState();
  }
	
	// Return true if everyone hit the ready state.
	AllReady() {
    let all_ready = true;
    for (let i = 0; i < 4; i++) {
      all_ready &= S$$.ready_tables[i];
    }
		return all_ready;
	}

  // Start the game if everyone is ready.
  CheckStartGame() {
    if (S$.game_stage === SF.GAME_STAGE_END_HAND) {
			return;
		}
    if (!this.AllReady()) {
      return;
    }
    S$$.score = [0, 0, 0, 0];
		S$$.score_history = [];
    this.GenerateHand();
  }
	
	CheckStartHand() {
    if (S$.game_stage !== SF.GAME_STAGE_END_HAND) {
			return;
		}
    if (!this.AllReady()) {
      return;
    }
		this.GenerateHand();
	}

  GenerateHand() {
    S$$.trick = null;
    S$$.cards = [];
    S$$.first_out = null;
    S$$.active_table = -1;
    S$$.num_passes = 0;
    S$$.ready_tables = [false, false, false, false];
    S$$.ready_trades = [false, false, false, false];
    S$$.picked_up = [false, false, false, false];
    S$$.tichu = [false, false, false, false];
    S$$.grand_tichu = [false, false, false, false];
    S$$.passed_cards = [[], [], [], []];
    S$$.taken_cards = [[], [], [], []];
    S$$.orig_passed_cards = null;
    S$$.wish = null;
		S$$.dragon_owner = null;
		S$$.ready_to_give_dragon = false;
		S$$.table_to_give_dragon = false;
		S$$.fresh_cards = true;

    S$$.game_stage = SF.GAME_STAGE_TRADE;

    // Set a random seed if requested.
		let seed;
		if (S$.shuffle_seed !== null)  {
			seed = S$.shuffle_seed;
			S$$.shuffle_seed = seed+'X';
		} else {
			Math.seedrandom(new Date());
			seed = Math.floor(Math.random()*100000000000)+'';
		}
		S$$.past_shuffle_seed = seed;
    Math.seedrandom(seed);
		
    // Randomly generate hands.
    let cards = [];
    for (let i = 0; i < SF.NUM_CARDS; i++) {
      cards.push(i);
    }
    S$$.cards = [];  // 4 empty hands.
    for (let table = 0; table < 4; table++) {
      S$$.cards.push([]);
      for (let card_num = 0; card_num < SF.HAND_SIZE; card_num++) {
        let index = Math.floor(Math.random() * cards.length);
        S$$.cards[table].push(cards[index]);
        cards.splice(index, 1);
      }
    }
    S$$.orig_cards = SU.Clone(S$$.cards);
    S$$.event_message = {large: SF.SYMBOL_PLAY, small: '', sound: "SOUND_START_TURN"};
  }

  // Start the tricks if everyone is ready.
  CheckGeneratePlay() {
    let all_ready = true;
    for (let i = 0; i < 4; i++) {
      all_ready &= S$$.ready_trades[i];
    }
    if (!all_ready) {
      return;
    }

    this.ResolvePasses(S$$);
		S$$.orig_cards_resolved = SU.Clone(S$$.cards);

    S$$.ready_trades = [false, false, false, false];
    S$$.picked_up = [false, false, false, false];
    S$$.game_stage = SF.GAME_STAGE_PLAY;
    S$$.trick_history = [];
    //S$$.event_message = {sound: "SOUND_GONG", seed: new Date()};		
    for (let table = 0; table < 4; table++) {
      for (let card of S$$.cards[table]) {
        if (card === SF.ONE) {
          S$$.active_table = table;
        }
      }
    }
    //S$$.event_message = {large: SF.SYMBOL_PLAY, small: ' '};
		S$$.event_message = {large: SF.SYMBOL_PLAY, small: '', sound: "SOUND_PASS"};
  }

  // Pass cards to each other.
  ResolvePasses(state) {
    // Reminder don't use S$ here.
    if (state.passed_cards[0].length === 0) {
      return;
    }
    state.orig_passed_cards = SU.Clone(state.passed_cards);
    // Clear out cards removed from the hands.
    for (let table = 0; table < 4; table++) {
      let cards = state.cards[table];
      let passed = state.passed_cards[table];
      state.cards[table] = CardLogic.RemoveCards(cards, passed);
    }
    // Add cards that were passed.
    // Item order needs to be left / top / right relative to the receiving
    // player.
    for (let table = 0; table < 4; table++) {
      let passed = state.passed_cards[table];
      for (let i = 0; i < passed.length; i++) {
        let target_table = plus1(table + i);
        state.cards[target_table].push(passed[i]);
      }
      state.cards[table] = state.cards[table].sort(function(l, r) {
        return l - r;
      });
    }
    state.passed_cards = [[], [], [], []];
  }

  SortHand() {
    let me = this;
    this.card_icons = this.card_icons.sort(function(left_icon, right_icon) {
      let left = left_icon.card_num;
      let right = right_icon.card_num;
      if (left === SF.PHOENIX && me.choice_phoenix !== null) {
        left = me.choice_phoenix+SF.PHOENIX_RANGE;
      }
      if (right === SF.PHOENIX && me.choice_phoenix !== null) {
        right = me.choice_phoenix+SF.PHOENIX_RANGE;
      }
      return CardLogic.CardSortFunction(left, right);
    });
    if (localStorage[SF.LOCALSTORAGE_REVERSE_SORT]) {
      this.card_icons = this.card_icons.reverse();
    }
    this.RepositionCards();
  }

  RepositionCards() {
    for (let i = 0; i < this.card_icons.length; i++) {
      this.card_icons[i].SetPosition(i, this.card_icons.length);
    }
  }

  ToggleTradeCards(pass_override) {
		let table = S$.player_tables[this.player_name];
		if (pass_override) {
      S$$.passed_cards[table] = pass_override;
		} else if (!S$.ready_trades[table]) {
      // Trying to lock in. Check there are enough cards.
      let num_trading = 0;
      for (let card of this.card_icons) {
        if (card.trading) {
          num_trading++;
        }
      }
      if (num_trading !== 3) {
        SU.message('Missing cards');
        return;
      }
      let passes = [];
      for (let trade of this.trade_icons) {
        for (let card of this.card_icons) {
          if (card.x === trade.x && card.y === trade.y) {
            passes.push(card.card_num);
          }
        }
      }
      S$$.passed_cards[table] = passes;
    } else {
      S$$.passed_cards[table] = [];
    }
    S$$.ready_trades[table] = !S$$.ready_trades[table];
    S$$.event_message = {sound: "SOUND_PLAY", seed: new Date()};		
    this.CheckGeneratePlay();
    this.PushState();
  }

  PickUpCards() {
    S$$.picked_up[S$$.player_tables[this.player_name]] = true;
    S$$.event_message = {sound: "SOUND_PLAY", seed: new Date()};		
    this.PushState();
  }

	CanCallGrand() {
		let table = S$.player_tables[this.player_name];
		if (!(table >= 0)) {
			return false;
		}
		return S$.game_stage === SF.GAME_STAGE_TRADE && !S$.picked_up[table];
	}

  ToggleGrand() {
		if (!this.CanCallGrand()) {
      SU.message("Can't call now");
			return;
		}
		let table = S$$.player_tables[this.player_name];
		S$$.grand_tichu[table] = !S$$.grand_tichu[table];
    S$$.tichu[table] = false;
    let message = S$$.grand_tichu[table] ?
        SF.SYMBOL_GRAND :
        '-' + SF.SYMBOL_GRAND;
		let sound = S$$.grand_tichu[table] ? "SOUND_GONG" : undefined;
    S$$.event_message = {large: message, small: this.player_name, sound: sound};
    this.PushState();
  }
	
	CanCallTichu() {
		let table = S$.player_tables[this.player_name];
		if (!(table >= 0)) {
			return false;
		}
		if (S$.game_stage !== SF.GAME_STAGE_TRADE && S$.game_stage !== SF.GAME_STAGE_PLAY) {
			return false;
		}
		if (S$.first_out !== null) {
			return false;
		}
		if (!S$.grand_tichu || S$.grand_tichu[table]) {
			return false;
		}
		if (S$.game_stage === SF.GAME_STAGE_PLAY && this.card_icons.length !== SF.HAND_SIZE) {
			return false;
		}
		return true;
	}

  ToggleTichu() {
		if (!this.CanCallTichu()) {
      SU.message("Can't call now");
			return;
		}		
		let table = S$$.player_tables[this.player_name];
		S$$.tichu[table] = !S$$.tichu[table];
    S$$.grand_tichu[table] = false;
    let message = S$$.tichu[table] ? SF.SYMBOL_TICHU : '-' + SF.SYMBOL_TICHU;
		let sound = S$$.tichu[table] ? "SOUND_GONG" : undefined;
    S$$.event_message = {large: message, small: this.player_name, sound: sound};
    this.PushState();
  }

  //
  // Play and shape calculations.
  //

  // Returns pinned card numbers.
  GetPinned() {
    let pinned = [];
    for (let icon of this.card_icons) {
      if (icon.pinned) {
        pinned.push(icon.card_num);
      }
    }
    return pinned;
  }

  // Pass. CanPass() has been called before this.
  Pass() {
    if (!this.IsActivePlayer()) {
      return;
    }
    let cards = this.GetPinned();
    if (cards.length !== 0 && this.CanPlayerPlay()) {
      SU.message('Deselect cards to pass');
      return;
    }
    S$$.active_table = plus1(S$.active_table);
    S$$.trick.push(
        {cards: [], pass: true, table: S$.player_tables[this.player_name]});
    S$$.event_message = {sound: "SOUND_PASS", table: S$$.active_table};
    this.ShiftActiveTable();
    S$$.num_passes++;
    this.CheckTrickEnd();
    this.PushState();
  }

  CheckTrickEnd(force_end) {
    if (S$$.num_passes < 3 && !force_end) {
      return;
    }
		if (S$$.ready_to_give_dragon !== true && S$$.table_to_give_dragon !== null && S$$.table_to_give_dragon !== undefined && S$$.table_to_give_dragon !== false) {
			S$$.ready_to_give_dragon = true;
	    return;
		}		
    let last_play = CardLogic.LastPlay(S$$.trick);
    // The trick is done.
    let trick_owner = last_play.table;
    if (last_play.dragon_target_table !== undefined) {
      trick_owner = last_play.dragon_target_table;
			S$$.dragon_owner = last_play.dragon_target_table;
      S$$.event_message = {
				image: "IMAGE_DRAGON",
        small: S$.table_players[last_play.dragon_target_table]
      };			
    }
    for (let play of S$$.trick) {
      for (let card of play.cards) {
        S$$.taken_cards[trick_owner].push(card);
      }
    }
    S$$.trick_history.push(SU.Clone(S$$.trick));
    S$$.trick = null;
  }
	
	// The dragon has been taken. Its owner needs to give it
	// away and close out the trick.
	AssignDragon() {
		if (S$.undoing) {
			// Allow backing up through dragon choice.
			// This forces reselection with a delay.
			this.choice_dragon = null;
		}
		// Figure out what needs to happen with the dragon.
		let table = this.GetTableNum();
		let left_table = plus1(table);
		let right_table = plus3(table);
    let last_play = CardLogic.LastPlay(S$$.trick);
    if (this.choice_dragon === null) {
			if (S$.first_out >= 0 && (S$.first_out === left_table || S$.first_out === right_table)) {
				// If an opponent went out first, dragon goes to them anyway. Auto-select it if possible.
				last_play.dragon_target_table = S$.first_out;
			} else if (S$.cards[left_table].length === 0 || S$.cards[right_table].length === 0) {
				// If one opponent is out, always give it to the player that's not out.
				last_play.dragon_target_table = S$.cards[left_table].length === 0 ? right_table : left_table;
			} else if (this.ai) {
				/*last_play.dragon_target_table = */this.ai.ChooseDragonTarget(left_table, right_table);
				return false;
		  } else {
				// Need to pick the direction.
        this.choose_dragon = true;
        SU.message('Choose dragon direction');
        this.choice_trigger_play = true;
        this.renderer.FullRedraw();
        return false;
			}
    } else {
      if (this.choice_dragon === SF.SYMBOL_DRAGON_LEFT) {
        last_play.dragon_target_table = left_table;
      } else {  // Right.
        last_play.dragon_target_table = right_table;
      }
    }
		S$$.table_to_give_dragon = null;
		S$$.ready_to_give_dragon = false;
    let hand_end = this.CheckHandEnd();
    this.CheckTrickEnd(/*force_end=*/ hand_end !== HAND_NOT_ENDED);
    if (hand_end !== HAND_NOT_ENDED) {
      this.ExecuteHandEnd(hand_end);
    }
    this.PushState();
	}

  RemoveCards(cards) {
    let table = S$.player_tables[this.player_name];
    S$$.cards[table] = CardLogic.RemoveCards(S$$.cards[table], cards);
    /*
    S$$.cards[table] = S$$.cards[table].filter(function(card) { // filter()
    needs true to keep it. for (let candidate of cards) { if (candidate ===
    card) { return false;
                    }
            }
            return true;
    });
    */
    this.card_icons = this.card_icons.filter(function(icon) {
      for (let candidate of cards) {
        if (candidate === icon.card_num) {
          return false;
        }
      }
      return true;
    });
    this.RepositionCards();
    if (S$$.cards[table].length === 0 && S$$.first_out === null) {
      S$$.first_out = table;
    }
		return S$$.cards[table].length;
  }

  IsActivePlayer() {
		if (!S$$.player_tables) return false;
    let table = S$$.player_tables[this.player_name];
    return table >= 0 && S$$.active_table === table;
  }

  // Try to play the currently selected cards.
  Play(/*optional*/bomb_cards, /*optional*/cards_override) {
    if (!this.IsActivePlayer() && !bomb_cards) {
      return false;
    }
		let event_message = {};
    let cards = bomb_cards || cards_override || this.GetPinned();
    if (cards.length === 0) {
      SU.message('Nothing selected');
      return false;
    }
    let last_play = CardLogic.LastPlay(S$.trick);
    if (this.choice_phoenix !== null && cards.length > 1) {
      cards = CardLogic.CastPhoenix(cards, this.choice_phoenix);
    }
    let shape = CardLogic.GetShape(cards, last_play);
    if (CardLogic.ContainsCard(
            cards, SF.PHOENIX, /*skip_phoenix_cast=*/ true) &&
        cards.length > 1) {
      // Trying to play a phoenix without selecting the type.
      // See if the desired form can be inferred.
      // It can be inferred when there is only one valid possible value.
			let valid_values = CardLogic.ValidPhoenixValues(cards, last_play);
      if (valid_values.length === 1) {
        cards = CardLogic.CastPhoenix(cards, valid_values[0]);
        shape = CardLogic.GetShape(cards);
      }
    }

    if (this.choice_phoenix === null &&
        CardLogic.ContainsCard(
            cards, SF.PHOENIX, /*skip_phoenix_cast=*/ true) &&
        cards.length > 1) {
      this.choose_phoenix = true;
      SU.message('Choose phoenix form');
      this.choice_trigger_play = true;
      this.renderer.FullRedraw();
      return false;
    }
		// Force the wish. Note a bomb doesn't need to include the wish, unless it's the player's main play.
    if (this.CanFulfillWish() && !this.FulfillsWish(cards) && this.IsActivePlayer()) {
      SU.message(cardStr(S$.wish) + ' wish in effect');
      return false;
    }
    // Check that the shape is a legal play.
    if (!this.disable_checks) {
			let error = CardLogic.CheckShapesAndFit(cards, shape, last_play)
			if (error) {
				SU.message(error);
				return false;
			}
    }
    if (CardLogic.ContainsCard(cards, SF.ONE)) {
      if (this.choice_one === null) {
        this.choose_one = true;
        SU.message('Choose wish');
        this.choice_trigger_play = true;
        this.renderer.FullRedraw();
        return false;
      }
      if (this.choice_one !== SF.SYMBOL_NO_WISH) {
        event_message = {
					image: "IMAGE_WISH",
          small: cardStr(this.choice_one)
        };
        S$$.wish = this.choice_one;
        shape.wish = this.choice_one;
      }
    }
		/*
    if (CardLogic.ContainsCard(cards, SF.DRAGON)) {
			// Figure out what needs to happen with the dragon.
			let left_table = (S$.active_table + 1) % 4;
			let right_table = (S$.active_table + 3) % 4;
      if (this.choice_dragon === null) {
				if (S$.first_out >= 0 && (S$.first_out === left_table
   					|| S$.first_out === right_table)) {
					// If an opponent went out first, dragon goes to them anyway. Auto-select it if possible.
					shape.dragon_target_table = S$.first_out;
				} else if (S$.cards[left_table].length === 0 || S$.cards[right_table].length === 0) {
					// If one opponent is out, always give it to the player that's not out.
					shape.dragon_target_table = S$.cards[left_table].length === 0 ? right_table : left_table;
			  } else {
					// Need to pick the direction.
	        this.choose_dragon = true;
	        SU.message('Choose dragon direction');
	        this.choice_trigger_play = true;
	        this.renderer.FullRedraw();
	        return false;
				}
      } else {
	      if (this.choice_dragon === SF.SYMBOL_DRAGON_LEFT) {
	        shape.dragon_target_table = left_table;
	      } else {  // Right.
	        shape.dragon_target_table = right_table;
	      }
      }
    }
		*/
    // Looks good. Play it.
    if (CardLogic.ContainsCard(cards, SF.DRAGON)) {
			S$$.table_to_give_dragon = this.GetTableNum();
		}
		if (bomb_cards) {
			// Take over active table.
			S$.active_table = S$.player_tables[this.player_name];
			S$$.active_table = S$.player_tables[this.player_name];
			S$$.ready_to_give_dragon = false;
			S$$.table_to_give_dragon = null;
		}
    shape.table = S$.player_tables[this.player_name];
    if (shape.shape === SF.SHAPE_DOG) {
	    shape.table = plus2(S$.player_tables[this.player_name]);
		}
    shape.cards = cards;
    if (!S$$.trick) {
      S$$.trick = [];
    }
    S$$.trick.push(shape);
    S$$.active_table = plus1(S$.active_table);
    S$$.num_passes = 0;
    if (shape.shape === SF.SHAPE_DOG) {
      S$$.num_passes = 3;
      S$$.active_table = plus2(S$.active_table);
    }
    this.ShiftActiveTable();
    if (shape.shape === SF.SHAPE_4BOMB || shape.shape === SF.SHAPE_FLUSHBOMB) {
      // Don't give away dragon when bombed.
			S$$.table_to_give_dragon = null;
    }
    // if (S$.wish !== null && CardLogic.ContainsCard(cards, S$.wish)) {
    if (S$.wish !== null && this.FulfillsWish(cards)) {
      event_message = {
        //large: '-',
				image: "IMAGE_WISH",
        small: cardStr(S$.wish)+" fulfilled"
      };
      S$$.wish = null;
    }
    let cards_left = this.RemoveCards(cards);
    let hand_end = this.CheckHandEnd();
    this.CheckTrickEnd(/*force_end=*/ hand_end !== HAND_NOT_ENDED);
    if (hand_end !== HAND_NOT_ENDED) {
      this.ExecuteHandEnd(hand_end);
			event_message = S$$.event_message;
    }
		event_message.table = S$.active_table;
		if (!event_message.sound) {
			event_message.sound = "SOUND_PLAY";
		}
		if (cards_left === 0) {
			event_message.sound = "SOUND_CHIME";
		}
    if (shape.shape === SF.SHAPE_DOG) {
			event_message.sound = "SOUND_DOG";
			event_message.image = "IMAGE_DOG";
//			S$.table_players[last_play.dragon_target_table]
			event_message.small = S$.table_players[plus2(S$.player_tables[this.player_name])];
		}		
		if (bomb_cards) {
	    event_message = {large: SF.SYMBOL_BOMB, small: this.player_name, sound: "SOUND_BOMB"};
		}
		S$$.event_message = event_message;
		this.CheckPointsGame();
    this.PushState();
		return true;
  }

  // True if there's a wish in effect and the player can fulfill it.
  CanFulfillWish() {
    if (S$.wish !== null) {
      for (var it = this.legal_play_cards.values(), card = null;
           card = it.next().value;) {
        // Note this is only looking at unique card values.
        if (cardNum(S$.wish) === cardNum(card)) {
          return true;
        }
      }
    }
    return false;
  }

  FulfillsWish(cards) {
    if (S$.wish === null) {
      return true;
    }
    for (let card of cards) {
      if (cardNum(card) === cardNum(S$.wish) && card < SF.PHOENIX_RANGE) {
        return true;
      }
    }
    return false;
  }

  // Return true if a pass is allowed.
  CanPass() {
    if (!S$.trick || S$.trick.length === 0) {
      return false;
    }
    if (S$.num_passes >= 3) {
      // New play needed.
      return false;
    }
    if (this.CanFulfillWish()) {
      return false;
    }
    return true;
  }

  // Return true if a play is possible.
  CanPlayerPlay() {
    return this.legal_play_cards && this.legal_play_cards.size !== 0;
  }
	
	BombIn(cards) {
    if (S$.game_stage !== SF.GAME_STAGE_PLAY) {
      SU.message('Hand not started');
      return;
    }
		
		if (S$.trick === null && S$.trick_history.length === 0) {
      SU.message('Play not started');
      return;
		}
		
    this.choose_dragon = false;
		let prior_good_state = SU.Clone(S$);
		
		if (S$.trick === null) {
			// Special case: bombing in after everyone has passed and the cards collected.
			// The bomb player didn't have a chance to bomb in before
			// collecting the cards, so need to undo some state.
			let restore_state = this.prior_state_for_undo;
			restore_state.state_ordinal++;
		  let last_trick =
		      restore_state.trick_history[restore_state.trick_history.length - 1];
			if (last_trick) {
		    let last_play = CardLogic.LastPlay(last_trick);
				if (last_play && last_play.shape == SF.SHAPE_DOG) {
		      SU.message("Can't bomb dog");
		      return false;
				}
			}
			// Prepare for playing before the cards were collected.
			S$ = SU.Clone(restore_state);
			S$$ = SU.Clone(restore_state);
		}
		/*
    if (!S$.trick || S$.trick.length === 0 || S$.num_passes >= 3) {
      SU.message('Play not started');
      return false;
    }
		*/
	  let play_success = this.Play(cards)
		if (!play_success) {
			// Bring it back to the actual state.
			S$ = SU.Clone(prior_good_state);
			S$$ = SU.Clone(prior_good_state);
		}
	}

  GetHeldCards() {
    let cards = [];
    for (let icon of this.card_icons) {
      cards.push(icon.card_num);
    }
    return cards;
  }

  // Returns a list of the player's bombs (in general, not based on current plays).
  AvailableBombs() {
    // Get them from icons, in case the player hasn't picked up.
    return CardLogic.AvailableBombs(this.GetHeldCards());
  }

  // If the active table is on a player with no cards, keep shifting.
  ShiftActiveTable() {
    let max_tries = 4;  // Shouldn't really need this with good CheckHandEnd,
                        // but just in case.
    for (let i = 0; i < max_tries; i++) {
      if (S$$.cards[S$$.active_table].length === 0) {
        S$$.num_passes++;
        S$$.active_table = plus1(S$$.active_table);
      }
    }
  }

  // Returns status of the hand ending.
  CheckHandEnd() {
    let tables_with_cards = [];
    for (let i = 0; i < 4; i++) {
      if (S$$.cards[i].length > 0) {
        tables_with_cards.push(i);
      }
    }
    if (tables_with_cards.length === 2) {
      // Check the 1-2.
      if (tables_with_cards[0] % 2 === tables_with_cards[1] % 2) {
				S$$.table_to_give_dragon = null;
        return HAND_END_ONE_TWO;
      }
    } else if (tables_with_cards.length <= 1) {
			if (S$$.ready_to_give_dragon !== true && S$$.table_to_give_dragon !== null && S$$.table_to_give_dragon !== undefined && S$$.table_to_give_dragon !== false) {
				S$$.ready_to_give_dragon = true;
		    return HAND_NOT_ENDED;
			}
      return HAND_END_NORMAL;
    }
    return HAND_NOT_ENDED;
  }

  // Hand is done! End it here. Count it up. And prepare to deal anew.
  ExecuteHandEnd(hand_end_type) {
    let last_out = -1;
    for (let i = 0; i < 4; i++) {
      if (S$$.cards[i].length > 0) {
        last_out = i;
        break;
      }
    }

    let my_table = S$.player_tables[this.player_name];
    // Active player takes the remaining player's hand.
    for (let card of S$$.cards[last_out]) {
      S$$.taken_cards[my_table].push(card);
    }
    // First out takes the remaining player's taken cards.
    for (let card of S$$.taken_cards[last_out]) {
      S$$.taken_cards[S$$.first_out].push(card);
    }
    S$$.taken_cards[last_out] = [];

    // Score it up.
    let scores = [0, 0, 0, 0];
    for (let table = 0; table < 4; table++) {
      let cards = S$$.taken_cards[table];
      for (let card of cards) {
        if (card < SF.DOG) {  // Avoid casted phoenix.
          if (cardStr(card) == '5') {
            scores[table] += 5;
          } else if (cardStr(card) == '10' || cardStr(card) == 'K') {
            scores[table] += 10;
          }
        } else {
          if (card === SF.PHOENIX || card >= SF.PHOENIX_RANGE) {
            scores[table] -= 25;
          } else if (card === SF.DRAGON) {
            scores[table] += 25;
          }
        }
      }
		}
    if (hand_end_type === HAND_END_ONE_TWO) {
      // Team takes all the points and gets bonus.
      scores = [0, 0, 0, 0];
      scores[my_table] = 200;
    }
    for (let table = 0; table < 4; table++) {
      if (S$$.grand_tichu[table]) {
        if (table === S$$.first_out) {
          scores[table] += 200;
        } else {
          scores[table] -= 200;
        }
      } else if (S$$.tichu[table]) {
        if (table === S$$.first_out) {
          scores[table] += 100;
        } else {
          scores[table] -= 100;
        }
      }
    }
    for (let table = 0; table < 4; table++) {
      S$$.score[table] += scores[table];
    }
		let score_history = {scores: SU.Clone(scores), tichu: SU.Clone(S$$.tichu), grand: SU.Clone(S$$.grand_tichu), first_out: S$$.first_out};
		S$$.score_history.push(score_history);

		// Note grabbing from history. Active tricks are gone.
    let last_play =
        S$$.trick_history[S$$.trick_history.length - 1];
    last_play.scores = SU.Clone(scores);
    scores = this.GetScores(S$$);
    if ((scores[0] >= 1000 || scores[1] >= 1000) && scores[0] != scores[1]) {
			this.GenerateEndGame();
      S$$.event_message = {large: SF.SYMBOL_END_GAME, small: ''};
    } else {
      S$$.event_message = {large: SF.SYMBOL_END_HAND, small: ''};
	    S$$.active_table = -1;
	    S$$.tichu = [false, false, false, false];
	    S$$.grand_tichu = [false, false, false, false];
	    S$$.ready_tables = [false, false, false, false];
			S$$.game_stage = SF.GAME_STAGE_END_HAND;
    }
		Gichu.IconPlayer.SwapInPlayers();
  }
	
	GenerateEndGame() {
    S$$.ready_tables = [false, false, false, false];
    S$$.game_stage = SF.GAME_STAGE_END_GAME;
    S$$.active_table = -1;
    S$$.tichu = [false, false, false, false];
    S$$.grand_tichu = [false, false, false, false];
	}

  ChoiceOne() {
    this.choice_trigger_play = false;
    this.choose_one = !this.choose_one;
    this.choose_phoenix = false;
    this.choose_dragon = false;
    this.renderer.FullRedraw();
  }

  ChoicePhoenix() {
    this.choice_trigger_play = false;
    this.choose_phoenix = !this.choose_phoenix;
    this.choose_dragon = false;
    this.choose_one = false;
    this.renderer.FullRedraw();
  }

  ChoiceDragon() {
    this.choice_trigger_play = false;
    this.choose_dragon = !this.choose_dragon;
    this.choose_phoenix = false;
    this.choose_one = false;
    this.renderer.FullRedraw();
  }

  ChooseOne(choice) {
    this.choose_one = false;
    this.choice_one = choice;
    if (this.choice_trigger_play && choice !== null) {
      this.Play();
    }
    this.choice_trigger_play = false;
    this.renderer.FullRedraw();
  }

  ChoosePhoenix(choice) {
    this.choose_phoenix = false;
    this.choice_phoenix = choice;
    if (!this.custom_sorting) {
      this.SortHand();
    }
    if (this.choice_trigger_play && choice !== null) {
      this.Play();
    }
    this.choice_trigger_play = false;
    this.renderer.FullRedraw();
  }

  ChooseDragon(choice) {
    this.choose_dragon = false;
    this.choice_dragon = choice;
    //if (this.choice_trigger_play && choice !== null) {
    //  this.Play();
    //}
    this.choice_trigger_play = false;
		this.AssignDragon()
    //this.renderer.FullRedraw();
  }

  HasCard(card) {
		if (!this.card_icons) {
			return false;
		}
    for (let icon of this.card_icons) {
      if (icon.card_num === card) {
        return true;
      }
    }
		return false;
  }

  GetScores(data) {
    let table = data.player_tables[this.player_name];
    if (table < 0) table = 0;
    let us = data.score[table] + data.score[plus2(table)];
    let them = data.score[plus1(table)] + data.score[plus3(table)];
    return [us, them];
  }

  // Custom sort a card left/right. Sorts a single highlighted card
	// or any number of pinned cards.
  CustomSort(amount) {
    let over_cards = [];
		let hovering = null;
    if (this.force_selected_sort !== null) {
      over_cards = [this.force_selected_sort];
			hovering = this.force_selected_sort;
    } else {
      for (let i = 0; i < this.card_icons.length; i++) {
        if (this.card_icons[i].mouseIsOver()) {
          hovering = i;
        }
        if (this.card_icons[i].pinned) {
          over_cards.push(i);
        }
      }
			if (over_cards.length === 0 && hovering) {
				over_cards = [hovering];
			} else {
				hovering = null;
			}
    }
    if (over_cards.length === 0) {
      SU.message('Nothing selected.')
      return;
    }
		if (amount > 0) {
			// Need to walk against the moving direction to avoid swaps.
			over_cards = over_cards.reverse();
		}
    this.custom_sorting = true;
		for (let index of over_cards) {
	    let target = index + amount;
	    if (target < 0) {
	      target = 0;
	    } else if (target >= this.card_icons.length) {
	      target = this.card_icons.length - 1;
	    }
			if (hovering !== null) {
				hovering = target;
			}
			// Don't move into another pinned at the end.
			if (hovering !== null || !this.card_icons[target].pinned) {
		    let temp = this.card_icons[index];
		    this.card_icons[index] = this.card_icons[target];
		    this.card_icons[target] = temp;
			}
		}
    this.RepositionCards();
    if (hovering !== null || this.force_selected_sort !== null) {
      // Hovering over a card. Keep it selected for additional movement.
      this.force_selected_sort = hovering;
    }
    this.renderer.DrawIcons();
  }
	ClearPinned() {
		for (let icon of this.card_icons) {
			icon.pinned = false;
		}
    this.RepositionCards();
		this.renderer.FullRedraw();  // For the clear pin button.
	}
	
	ToggleSeeAllCards() {
		if (S$.see_all[this.player_name]) {
			delete S$$.see_all[this.player_name];
	    this.PushState();
			return;
		}
		if (SG.keys_down[Gichu.Key.SHIFT]) {
			// Bypass confirmation.
			this.ToggleSeeAllCards2(/*confirmed=*/true);
			return;
		}
    SU.ConfirmWindow(
        'Confirm', 'View all cards while spectating?',
        this.ToggleSeeAllCards2.bind(this), '?');
	}
	ToggleSeeAllCards2(confirmed) {
		if (!confirmed) {
			return;
		}
		S$$.see_all[this.player_name] = true;
		this.PushState();
	}
	AttemptUndo() {
		if (SG.keys_down[Gichu.Key.SHIFT]) {
			// Bypass confirmation.
			this.AttemptUndo2(/*confirmed=*/true);
			return;
		}
    SU.ConfirmWindow(
        'Confirm', 'Really undo the last event?',
        this.AttemptUndo2.bind(this), '?');
	}
	AttemptUndo2(confirmed) {
		if (!confirmed) {
			return;
		}
    this.socket.emit('undo_state');
	}
	DoAutoFold() {
		// Make sure the player didn't fold already.
		if (!this.IsActivePlayer()) {
			return;
		}
		this.Pass();
	}
	CheckAutoFold() {
		if (!this.IsActivePlayer()) {
			return;
		}
    let last_play = CardLogic.LastPlay(S$.trick);
		if (!last_play || !last_play.cards) {
			return;
		}
		if (this.card_icons.length < 4 && this.card_icons.length < last_play.cards.length) {
			setTimeout(this.DoAutoFold.bind(this), 1000);
		}
	}
	
	// Returns a list of open tables.
	OpenTables() {
		let open_tables = [];
		for (let i = 0; i < 4; i++) {
			if (!S$.table_players[i]) {
				open_tables.push(i);
			}
		}
		return open_tables;
	}
	
	JoinRandomTable() {
		const open_tables = this.OpenTables();
		if (open_tables.length === 0) {
			return;
		}
		Math.seedrandom(new Date());
		let index = Math.floor(Math.random()*open_tables.length);
		if (this.empty_icons['empty'+open_tables[index]].TryClick(/*force=*/true)) {
	    S$$.event_message = {large: SF.SYMBOL_DICE, small: this.player_name, sound: "SOUND_PASS"};
			this.PushState();			
		}
	}
	
	BecamePointsGame() {
	  // It's not a points game if anyone called.
		for (let i = 0; i < 4; i++) {
			if (S$$.tichu[i] || S$$.grand_tichu[i]) {
				return false;
			}
		}
		let any_was_full = false;
		for (let i = 0; i < 4; i++) {
			if (S$.cards[i].length >= SF.HAND_SIZE) {
				any_was_full = true;
				break;
			}
		}
		let any_is_full = false;
		for (let i = 0; i < 4; i++) {
			if (S$$.cards[i].length >= SF.HAND_SIZE) {
				any_is_full = true;
				break;
			}
		}
		let any_was_out = false;
		for (let i = 0; i < 4; i++) {
			if (S$.cards[i].length === 0) {
				any_was_out = true;
				break;
			}
		}
		let any_is_out = false;
		for (let i = 0; i < 4; i++) {
			if (S$$.cards[i].length === 0) {
				any_is_out = true;
				break;
			}
		}
		// Not becoming a points game if a player was already out.
		if (any_was_out) {
			return false;
		}
		// It became a points game if the last player with 14 cards played a card.
		if (any_was_full && !any_is_full) {
			return true;
		}
		// It became a points game if someone went out, and there's 14 cards in a hand.
		if (any_is_full && any_is_out) {
			return true;
		}
		// Otherwise it didn't become a points game.
		return false;
	}
	
	CheckPointsGame() {
		if (!this.BecamePointsGame()) {
			return;
		}
		if (!S$$.event_message.image && !S$$.event_message.small) {
			S$$.event_message.small = "Points Hand";
			S$$.event_message.sound = "SOUND_ALERT";
		}
	}
	
	playSound(sound) {
		if (this.ai) {
			// Skip sound on tabs for bots.
			return;
		}
	  sound.volume = SG.sound_volume;
	  if (sound.paused) {
	    sound.play();
	  } else {
	    sound.currentTime = 0
	  }
	}	
	
};
})();
