/*
 * Options Renderer object
 */
(function() {

Gichu.OptionsRenderer = class {
  disable_auto_fullscreen = false;
  teir = null;
  constructor(table_tier) {
    this.context = SC.layer2;
    this.tier = table_tier;
  }
  activate() {
    SG.activeTier = this;
    this.render();
  }
  render() {
    SU.displayBorder('Game Options', this.context);

		let y = 100;
    SU.text(this.context, "Player", 100, y, SF.FONT_L, '#FFF');
		y += 10;
    SB.add(
        100, y, SB.imgText('Player name: ' + this.tier.player_name, 12, 235),
        this.ChangeName.bind(this));
		y += 30;
    SB.add(
        100, y, SB.imgText('Icon Image URL: ' + S$.player_icons[this.tier.player_name], 12, 235),
        this.ChangeIcon.bind(this));
				
		y += 70;
    SU.text(this.context, "Interface", 100, y, SF.FONT_L, '#FFF');
		y += 10;
		let sort_text =
		    localStorage[SF.LOCALSTORAGE_REVERSE_SORT] ? 'Right' : 'Left';
		SB.add(
		    100, y, SB.imgText('Sort Highest ' + sort_text, 12, 235),
		    this.ToggleSortOrder.bind(this));
		y += 30;
    SB.add(
        100, y, SB.imgText('Full Screen (Esc to exit)', 12, 235),
        this.Fullscreen.bind(this));
		y += 30;
    let aspect_text =
        localStorage[SF.LOCALSTORAGE_UNLOCK_RATIO] ? 'Lock' : 'Unlock';
    SB.add(
        100, y, SB.imgText(aspect_text + ' Aspect Ratio', 12, 235),
        this.ToggleAspectLock.bind(this));
		y += 30;
    SB.add(
        100, y, SB.imgText('Sound Volume: '+(SG.sound_volume*100)+"%", 12, 235),
        this.ChangeSound.bind(this));

		y += 70;
    SU.text(this.context, "Game State", 100, y, SF.FONT_L, '#FFF');
		y += 10;
    SB.add(
        100, y, SB.imgText('Set Next Shuffle Seed', 12, 235),
        this.SetShuffleSeed.bind(this));
		y += 30;
    SB.add(
        100, y, SB.imgText('Fully Reset Table', 12, 235),
        this.ResetTable.bind(this));
		y += 30;
    SB.add(
        100, y, SB.imgText('Deal Fresh Hand', 12, 235),
        this.DealFreshHand.bind(this));

    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 150, 80, buttx, this.fullteardown.bind(this));

    let current_table = S$.player_tables[this.tier.player_name] === -1 ?
        'Spectator' :
        String.fromCharCode(
            'A'.charCodeAt() + S$.player_tables[this.tier.player_name]);

		let shuffle_seed = S$.shuffle_seed === null ? "<not set>" : S$.shuffle_seed;
		let past_shuffle_seed = S$.past_shuffle_seed === null ? "<game not started>" : S$.past_shuffle_seed;
    let hotkeys_text = 
				'Current seat: ' + current_table + '\n' +
		    'Next shuffle seed: ' + shuffle_seed + '\n' +
		    'Past shuffle seed: ' + past_shuffle_seed + '\n\n' +
        'Hotkeys:\n' +
        '  CTRL: Pass\n' +
        '  SPACE: Play, pick up, toggle ready and lock pass.\n' +
        '  C: Clear pinned cards\n' +
        '  X: Clear pinned cards and pass\n' +
        '  T,G: Call tichu / grand\n' +
        '  O: Show options\n' +
        '  S: Show scores\n' +
        '  V: Toggle table view\n' +
        '  =: Test framework\n' +
        '  ←,→ / A,D: Sort card\n'

    SU.wrapText(
        this.context, hotkeys_text, SF.HALF_WIDTH, 100, 500, 25, SF.FONT_L, '#FFF');
				
    let version_text = 
		    'GICHU\n' +
				'Version: ' + SF.VERSION + '\n';
    SU.wrapText(
        this.context, version_text, SF.HALF_WIDTH, 500, 400, 25, SF.FONT_L, '#FFF');
				
  }
  Fullscreen() {
    this.disable_auto_fullscreen = true;
    SU.GoFullscreen();
  }
  ToggleAspectLock() {
    if (localStorage[SF.LOCALSTORAGE_UNLOCK_RATIO]) {
      delete localStorage[SF.LOCALSTORAGE_UNLOCK_RATIO];
    } else {
      localStorage[SF.LOCALSTORAGE_UNLOCK_RATIO] = true;
    }
    this.ResetUI();
  }
  ToggleSortOrder() {
    if (localStorage[SF.LOCALSTORAGE_REVERSE_SORT]) {
      delete localStorage[SF.LOCALSTORAGE_REVERSE_SORT];
    } else {
      localStorage[SF.LOCALSTORAGE_REVERSE_SORT] = true;
    }
    this.tier.SortHand();
    this.ResetUI();
  }
  ResetUI() {
    SU.ResetScreenResize();
    SU.HandleScreenResize();
    this.teardown();
    this.render();
  }
  ChangeName() {
    let old_name = this.tier.player_name;
    this.tier.RequestName();
    let new_name = this.tier.player_name;
    if (old_name == new_name) {
      return;
    }
		if (new_name.endsWith("bot")) {
			new_name = 'name_error';
			this.tier.player_name = new_name;
		} 
    delete S$$.player_tables[old_name];
    S$$.player_tables[new_name] = S$.player_tables[old_name];
    if (S$.table_players[S$$.player_tables[new_name]]) {
      S$$.table_players[S$$.player_tables[new_name]] = new_name;
    }

    this.fullteardown();
    this.tier.PushState();
    // this.ResetUI();
  }
	
  ChangeIcon() {
    let old_icon = S$$.player_icons[this.tier.player_name];
    this.tier.RequestIcon();
    let new_icon = S$$.player_icons[this.tier.player_name];
    if (old_icon == new_icon) {
      return;
    }
    this.fullteardown();
    this.tier.PushState();
  }
	
	SetShuffleSeed() {
		let seed = prompt('Enter a shuffle seed (leave blank to clear seed):', '');
		if (!seed || seed === "null") {
			SU.message("Seed cleared");
			seed = null;
		}
		S$$.shuffle_seed = seed;
    S$$.event_message = {large: '🍀', small: 'Shuffle seed: '+seed};		
    this.tier.PushState();
    this.fullteardown();
		//this.tier.ShowOptions();  // Doesn't show the updated version.
	}
	
	ResetTable() {
    SU.ConfirmWindow(
        'Confirm', 'Really reset the table and wipe out all state?',
        this.ResetTableConfirm.bind(this), '?');
	}
	
	ResetTableConfirm(confirmed) {
		if (!confirmed) {
			return;
		}
    S$$ = new Gichu.GameData();
		S$$.state_ordinal = S$.state_ordinal;
		S$$.table_card_name = S$.table_card_name;
		S$$.table_name = S$.table_name;
    S$$.event_message = {large: '♻️', small: "Reset All"};
    this.tier.PushState();
    this.fullteardown();
	}
	
	DealFreshHand() {
    SU.ConfirmWindow(
        'Confirm', 'Scrap the current hand and deal a new hand? Current score and teams will be preserved.',
        this.DealFreshHandConfirm.bind(this), '?');
	}	
	
	DealFreshHandConfirm(confirmed) {
		if (!confirmed) {
			return;
		}
    S$$.event_message = {large: '♻️', small: "Dealing Fresh Hand"};
		this.tier.GenerateHand();
    this.tier.PushState();
    this.fullteardown();
	}	
	
	ChangeSound() {
    let candidate_volume = prompt('Sound percent (0-100):', '');
    if (!candidate_volume || !(candidate_volume >= 0 && candidate_volume <= 100)) {
			SU.message("Invalid number");
      SG.sound_volume = 0.7;
    } else {
    	SG.sound_volume = candidate_volume / 100;
    }
    localStorage.sound_volume = SG.sound_volume;

    //this.fullteardown();
    this.ResetUI();
	}

  handleUpdate(deltaTime, movex, movey) {
    // no-op
  }
  handleKey(key) {
    switch (key) {
      case Gichu.Key.ESC:
      case Gichu.Key.X:
      case Gichu.Key.O:
        this.fullteardown();
        break;
      case Gichu.Key.F:
        this.Fullscreen();
        break;
      case Gichu.Key.R:
//        this.ToggleAspectLock();
        break;
      default:
        error('unrecognized key pressed in options: ' + key);
    }
  }

  fullteardown() {
    this.teardown();
    SU.PopTier();
  }

  // Renderer teardown.
  teardown() {
    SB.clear();
    this.context.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
  }
};
})();
