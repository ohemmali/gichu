(function() {

Gichu.TestPage = class {
  tier = null;
  constructor(tier) {
    this.tier = tier;
  }
	
  // Run test at startup, if any.
  StartupTest() {
     //this.ReadyTrades();
     //this.ReadyPlay();
		 // fast bots
  }

  StackCards() {
	//S$$.active_table = 0;
    //for (let table = 0; table < 4; table++) {
   	//  S$$.cards[table] = [SF.PHOENIX];
		//}
    //S$$.score[0] = 4000;
    //S$$.score[1] = 4001;
		//S$$.cards[0] = [SF.ONE, 6];
		//S$$.cards[1] = [2, 7, 7, 7, 7];

			//S$$.cards[table] = [SF.DRAGON];
		//	let off = table*14;
		//	S$$.cards[table] = [3+off,4+off];
		//}
		/*
    for (let table = 0; table < 4; table++) {
   	  //S$$.cards[table] = [table+5,table+6];
			//S$$.cards[table] = [SF.DRAGON];
			let off = table*14;
			S$$.cards[table] = [3+off,4+off,5+off,7+off,8+off,SF.PHOENIX];
	}
		*/
//S$$.cards[0] = [[4,5],[4,5],[4,5],[4,5]];
//S$$.cards[0] = [SF.ONE, 3, 3, 3, 3];
		//S$$.tichu=[false,false,true,true];
		//S$$.grand_tichu=[true,true,false,false];
		
	  //  for (let table = 0; table < 4; table++) {
	  // 	  S$$.cards[table] = [10]//[table+4];
		//	}
    // for (let table = 0; table < 4; table++) {
    // S$$.cards[table][3] = 54;
    // S$$.cards[table][4] = 53;
    // S$$.cards[table] = [3+table];
    //}
    // S$$.score = [499, 499, 499, 499];
		/*
		S$$.taken_cards[2] = S$$.cards[2];
		S$$.cards[2] = [];
		S$$.taken_cards[1] = S$$.cards[1];
		S$$.cards[1] = [];
		S$$.taken_cards[3] = S$$.cards[3];
		S$$.cards[3] = [];
		*/
  }	
  activate() {
    SF.ALLOW_NAVIGATE_AWAY = true;

    SG.activeTier = this;
    // clear in case coming back in
    SC.layer1.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    SC.layer2.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    SC.layer3.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    SU.rect(SC.layer1, 0, 0, SF.WIDTH, SF.HEIGHT, '#444');
    SU.text(SC.layer1, 'Test Framework', 20, 30, SF.FONT_XL, '#F88');

    var y = 50;
    let x = 30;

    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 150, 80, buttx, this.Teardown.bind(this));

    SB.add(
        x, y, SB.imgText('Ready Trades', 14, 200), this.ReadyTrades.bind(this));
    y += 50;
    SB.add(x, y, SB.imgText('Ready Play', 14, 200), this.ReadyPlay.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Print Cards', 14, 200), this.PrintCards.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Print Small', 14, 200),
        this.PrintSmallCards.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Disable Checks', 14, 200),
        this.DisableChecks.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Enable Checks', 14, 200),
        this.EnableChecks.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Force Hand End', 14, 200),
        this.ForceHandEnd.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Force Game End', 14, 200),
        this.ForceGameEnd.bind(this));
    y += 50;
    SB.add(
        x, y, SB.imgText('Log Game State', 14, 200),
        this.LogGameState.bind(this));
    y += 50;
  }

  handleUpdate(deltaTime, movex, movey) {
    // noop
  }
  PrintCards() {
    for (let i = 0; i < 56; i++) {
      SC.layer3.drawImage(SM.cards[i], (i % 14) * 90, Math.floor(i / 14) * 200);
    }
  }
  PrintSmallCards() {
    for (let i = 0; i < 56; i++) {
      SC.layer3.drawImage(
          SM.cards_small[i], (i % 14) * 90, Math.floor(i / 14) * 200);
    }
  }

  ReadyTrades() {
    S$$.ready_tables = [true, true, true, true];
    this.tier.CheckStartGame();
    SU.PopTier();
  }

  ReadyPlay() {
    S$$.ready_tables = [true, true, true, true];
    this.tier.CheckStartGame();
    //			S$ = SU.Clone(S$$);
    S$$.ready_trades = [true, true, true, true];
    for (let table = 0; table < 4; table++) {
      for (let i = 0; i < 3; i++) {
        S$$.passed_cards[table].push(S$$.cards[table][i]);
      }
    }
    this.tier.CheckGeneratePlay();
    this.tier.PushState();
    this.StackCards();
  }

  DisableChecks() {
    this.tier.disable_checks = true;
    SU.PopTier();
  }

  EnableChecks() {
    this.tier.disable_checks = false;
    SU.PopTier();
  }

  Teardown() {
    SU.PopTier();
  }

  ForceHandEnd() {
		//S$$.first_out = 0;
    //this.tier.ExecuteHandEnd(SF.HAND_END_NORMAL);
		this.tier.GenerateHand();
    this.tier.PushState();
    SU.PopTier();
  }

  ForceGameEnd() {
		this.tier.GenerateEndGame();
		this.tier.GenerateHand();
    this.tier.PushState();
    SU.PopTier();
  }
	
	LogGameState() {
		error(JSON.stringify(S$, null, 2));
	}

  handleKey(key) {
    switch (key) {
      case Gichu.Key.NUM1:
        this.starmap();
        break;
      case Gichu.Key.X:
      case Gichu.Key.EQUAL:
        this.Teardown();
        break;
      default:
        error('unrecognized key pressed in testpage: ' + key);
    }
  }
};
})();
