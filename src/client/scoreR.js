/*
 * Score Renderer object
 */
(function() {

Gichu.ScoreRenderer = class {
	context = null;
  teir = null;
  constructor(table_tier) {
    this.context = SC.layer2;
    this.tier = table_tier;
  }
  activate() {
    SG.activeTier = this;
    this.render();
  }
	IndexToX(index) {
		if (index === 0) {
			return SF.WIDTH*0.15;
		} else if (index === 1) {
			return SF.WIDTH*0.35;
		} else if (index === 2) {
			return SF.WIDTH*0.65;
		} else if (index === 3) {
			return SF.WIDTH*0.85;
		}
	}
	IndexToXClose(index) {
		if (index === 0) {
			return SF.WIDTH*0.18;
		} else if (index === 1) {
			return SF.WIDTH*0.32;
		} else if (index === 2) {
			return SF.WIDTH*0.68;
		} else if (index === 3) {
			return SF.WIDTH*0.82;
		}
	}
  render() {
    SU.displayBorder('Score Sheet', this.context);
    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 150, 80, buttx, this.teardown.bind(this));

    let scores = this.tier.GetScores(S$);
		
		let my_table = S$.player_tables[this.tier.player_name];
		if (!(my_table>=0)) my_table = 0;  // Specatating or other problems goes to default.
		let partner_table = plus2(my_table);
		let left_table = plus1(my_table);
		let right_table = plus3(my_table);
				
		this.PrintPlayerIcons(my_table, partner_table, left_table, right_table);

		//SU.line(this.context, SF.WIDTH*0.05, 170, SF.WIDTH*0.95, 170, "#888", 3);
		SU.line(this.context, SF.HALF_WIDTH, SF.HEIGHT*0.11, SF.HALF_WIDTH, SF.HEIGHT*0.2, "#888", 3);
		
		let y = 190;
		let tichus = [0, 0, 0, 0];
		let grands = [0, 0, 0, 0];
		let tichus_made = [0, 0, 0, 0];
		let grands_made = [0, 0, 0, 0];
		for (let score_history of S$.score_history) {
			let left = score_history.scores[my_table]+score_history.scores[partner_table];
			let right = score_history.scores[left_table]+score_history.scores[right_table];
			
			let index = 0;
			for (let table of [my_table, partner_table, left_table, right_table]) {
				let x = this.IndexToXClose(index);
				const font = '20pt monospace';
				if (score_history.grand[table]) {
					grands[table]++;
					SU.text(this.context, SF.SYMBOL_GRAND, x, y, font, "#FFF", 'center');
					if (score_history.first_out === table) {
						grands_made[table]++;
						SU.text(this.context, SF.SYMBOL_CHECK, x, y, font, "#0F0", 'center');
					} else {
						SU.text(this.context, SF.SYMBOL_X, x, y, font, "#F00", 'center');
					}
				} else if (score_history.tichu[table]) {
					++tichus[table];
					SU.text(this.context, SF.SYMBOL_TICHU, x, y, font, "#FFF", 'center');
					if (score_history.first_out === table) {
						tichus_made[table]++;
						SU.text(this.context, SF.SYMBOL_CHECK, x, y, font, "#0F0", 'center');
					} else {
						SU.text(this.context, SF.SYMBOL_X, x, y, font, "#F00", 'center');
					}
				}
				SU.text(this.context, left, SF.WIDTH*0.27, y, font, "#FFF", 'right');
				SU.text(this.context, right, SF.WIDTH*0.77, y, font, "#FFF", 'right');
				index++;
			}
			y += 35;
		}
		SU.line(this.context, SF.WIDTH*0.05, y-15, SF.WIDTH*0.95, y-15, "#888", 3);
		y += 25;
    SU.text(
        this.context, scores[0], SF.WIDTH*0.25, y, 'bold 30pt sans-serif', '#FFF',
        'center');
    SU.text(
        this.context, scores[1], SF.WIDTH*0.75, y, 'bold 30pt sans-serif', '#FFF',
        'center');
				
				/*
		// Show tichu totals.
		y = 585;
		SU.line(this.context, SF.WIDTH*0.05, y-30, SF.WIDTH*0.95, y-30, "#888", 3);
		const tichu_font = '20pt sans-serif';
		for (let type = 0; type < 2; type++) {
			for (let made = 0; made < 2; made++) {
				let symbol;
				let made_count;
				let total_count;
				if (type === 0) {
					symbol = SF.SYMBOL_GRAND;
					made_count = grands_made;
					total_count = grands;
				} else {
					symbol = SF.SYMBOL_TICHU;
					made_count = tichus_made;
					total_count = tichus;
				}
				let index = 0;
		    SU.text(
		        this.context, symbol, SF.HALF_WIDTH, y, '20pt sans-serif', '#FFF',
		        'center');
				if (made === 1) {  // Broken.
					SU.text(this.context, SF.SYMBOL_X, SF.HALF_WIDTH, y+1, '20pt sans-serif', "#F00", 'center');
				}
				for (let table of [my_table, partner_table, left_table, right_table]) {
					let x = this.IndexToX(index);
					if (made === 0) {
						SU.text(this.context, made_count[table], x, y, tichu_font, "#FFF", 'center');
					} else {
						SU.text(this.context, (total_count[table]-made_count[table]), x, y, tichu_font, "#FFF", 'center');
					}
					index++;
				}
				y += 35;
			}
		}
				*/
  }
	
	PrintPlayerIcon(name, x, y) {
		if (!name) {
			return;
		}
		let icon = this.tier.player_icons[name];
		if (!icon) {
			return;
		}
		icon.update(x, y, this.context);
	}
	
	PrintPlayerIcons(my_table, partner_table, left_table, right_table) {
		let my_name = S$.table_players[my_table];  // Might not be myself, if spectating.
		let partner_name = S$.table_players[partner_table];  // May be undefined.
		let left_name = S$.table_players[left_table];  // May be undefined.
		let right_name = S$.table_players[right_table];  // May be undefined.
		
		let y = 120;
		this.PrintPlayerIcon(my_name, this.IndexToX(0), y);
		this.PrintPlayerIcon(partner_name, this.IndexToX(1), y);
		this.PrintPlayerIcon(left_name, this.IndexToX(2), y);
		this.PrintPlayerIcon(right_name, this.IndexToX(3), y);
	}

  handleUpdate(deltaTime, movex, movey) {
    // no-op
  }
  handleKey(key) {
    switch (key) {
      case Gichu.Key.ESC:
      case Gichu.Key.X:
      case Gichu.Key.O:
        this.teardown();
        break;
      default:
        error('unrecognized key pressed in scoreshee: ' + key);
    }
  }

  // Renderer teardown.
  teardown() {
    SB.clear();
    this.context.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    SU.PopTier();
  }
};
})();
