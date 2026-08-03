/*
 * AI for bots.
 *
Ideas:
 - When shuffling random hands, could weight the hands based on who called
   (either instead of or in addition to weighting the results of the hands) 
 */
(function() {

	const fast_play = false;  // Skips added delay.
	const num_rands = Math.floor(Math.random()*1000+1001);
	let rands = null;
	let rand_index = 0;
	const max_rand = Math.floor(Math.random()*1000+1000);
	const kTichuCallAdvantage = 70;
	const kTichuOverallCallAdvantage = kTichuCallAdvantage+30;
	
	// Bonus points for card sheddability and control potential.
	const default_card_points = [0, 0, /*2*/ 0, 0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, /*10*/0.05, 0.08, 0.12, 0.17, /*A*/0.35];
	
	let working_counts = [];  // Reusable array.

Gichu.AI = class {
	tier = null;
	wait_action = null;
	need_to_pick_back_up = false;
	is_easy_bot = false;
	is_debug_bot = false;
	
  constructor(tier) {
		this.tier = tier;
		// Bot leading chards match Gichu.AiWindow at the end of this file.
		this.is_easy_bot = this.tier.player_name.startsWith(SF.SYMBOL_BOT+"E");
		this.is_debug_bot = this.tier.player_name.startsWith(SF.SYMBOL_BOT+"D");
		//this.is_debug_bot = true;
		Math.seedrandom(this.tier.player_name+new Date());
		rands = [];
		// Pregenerate randoms for fast lookup.
		for (let i = 0; i < num_rands; i++) {
			rands.push(Math.floor(Math.random()*max_rand));
		}		
  }
	
	static AddBotButton() {
    SU.PushTier(new Gichu.AiWindow(this.tier));
	}
	
	// An event was received. See if any action is needed.
	HandleStateChange(prior_state) {
		if (this.wait_action) {
			// Another event change before being able to fire.
			// Cancel anything in progress and check again.
			clearTimeout(this.wait_action);
			this.wait_action = null;
		}
		
		let table = this.tier.GetTableNum();
		if (!(table >= 0)) {
			// Not at a table.
			return;
		}
		
		switch (S$.game_stage) {
			case SF.GAME_STAGE_GATHER:
			case SF.GAME_STAGE_END_HAND:
			case SF.GAME_STAGE_END_GAME:
				this.RandomWait(100, 500, function() {
					this.HandleStageGetReady(table);
				});
				break;
			case SF.GAME_STAGE_TRADE:
				this.CheckNeedPickup(table, prior_state);
				this.RandomWait(1000, 2000, function() {
					this.HandleStageTrade(table, prior_state);
				});
				break;
			case SF.GAME_STAGE_PLAY:
				this.RandomWait(1000, 2000, function() {
					this.HandleStagePlay(table);
				});
				break;
			default:
				error("aierror");
		}
	}
	
	HandleStageGetReady(table) {
		if (!S$.ready_tables[table]) {
			this.tier.ToggleTableReady()
		}
	}
	
	// Run this part without the delay. To make sure it catches
	// all data changes.
	CheckNeedPickup(table, prior_state) {
		if (this.need_to_pick_back_up) {
			return;
		}
		// Check if someone called grand or tichu while trades are down.
		if (!S$.ready_trades[table] || !prior_state || !prior_state.tichu) {
			return;
		}
		for (let i = 0; i < 4; i++) {
			if (S$.tichu[i] !== prior_state.tichu[i] || S$.grand_tichu[i] !== prior_state.grand_tichu[i]) {
				// Pull the cards back and generate again.
				// Acount for delay / concurrency.
				this.need_to_pick_back_up = true;
				break;
			}
		}
	}
	
	HandleStageTrade(table, prior_state) {
		if (!S$.picked_up[table]) {
			if (!S$.grand_tichu[table]) {
				if (this.ShouldCallGrand(table)) {
					this.tier.ToggleGrand();
					return;
				}
			}
			this.tier.PickUpCards();
			return;
		}
		// Picked up. Check if someone recently called grand or tichu.
		if (this.need_to_pick_back_up) {
			this.need_to_pick_back_up = false;
			this.tier.ToggleTradeCards();
			return;
		}
		if (S$.ready_trades[table]) {
			// Already placed.
			return;
		}
		// Trade cards.
		this.CalculateTrade(table);
	}
	
	ShouldCallGrand(table) {
		if (S$.grand_tichu[table] || S$.grand_tichu[plus2(table)]) {
			// Self or partner called. Don't call.
			return false;
		}
		let control_points = 0;
		let cards_full = S$.cards[table];
		let cards = [];
		for (let i = 0; i < 8; i++) {
			cards.push(cards_full[i]);
		}
		for (const card of cards) {
			switch (card) {
  			case SF.DOG:
					control_points += 0.7;
					break;
  			case SF.PHOENIX:
					control_points += 0.9;
					break;
  			case SF.DRAGON:
					control_points += 1;
					break;
  			case SF.ONE:
					control_points += 0.5;
					break;
				default:
					let type = cardStr(card);
					if (type == 'A') control_points += 0.35;
					if (type == 'K') control_points += 0.05;
					break;
			}
		}
	  if (CardLogic.AvailableBombs(cards).length > 0) {
	  	control_points += 1.5;
	  }
		let grand_threshold = 1.7 + Math.random()/2;  // Needs tuning.
		// Check for desparation grand.
    let scores = this.tier.GetScores(S$);
		if (scores[0] < 600 && scores[1] > 800) {
			grand_threshold -= -0.5;
		} else if (scores[0] < 300 && scores[1] > 750) {
			grand_threshold -= -1;
		} else if (scores[0] < 100 && scores[1] > 700) {
			grand_threshold -= -1.5;
		}
		return control_points >= grand_threshold;
	}
	
	HandleStagePlay(table) {
		if (!this.tier.IsActivePlayer()) {
			// Nothing to be done. Bombs are currently played during turn, to avoid the
			// complexity of always checking.
			return;
		}
		if (!this.tier.CanPlayerPlay()) {
			// Makes for an easy decision.
			this.tier.Pass();
			return;
		}
		this.CalculateBestPlay(table);
	}
	
	RandomWait(min_ms, max_ms, callback) {
		if (fast_play) {
			min_ms = 50;
			max_ms = 50;
		}
		if (S$.undoing) {
			// All the players to click undos through the bots.
			min_ms += 5000;
			max_ms += 5000;
		}
		Math.seedrandom(this.tier.player_name+new Date());
		let callback_wrapper = function() {
			this.wait_action = null;
			callback.apply(this);
		};
		let timeout = Math.floor(Math.random()*(max_ms-min_ms))+min_ms;
		this.wait_action = setTimeout(callback_wrapper.bind(this), timeout);
	}
	
	ChooseDragonTarget(left_table_num, right_table_num) {
		// Note ChooseDragonTarget() can get called twice sometimes, don't
		// pass dragon twice.
		if (this.wait_action !== null) {
			return;
		}
		this.RandomWait(1000, 2500, function() {
			this.tier.ChooseDragon(this.ChooseDragonTarget2(left_table_num, right_table_num));
		});
	}
	
	// Dragon needs to be passed.
	ChooseDragonTarget2(left_table_num, right_table_num) {
		// Pass to the one that didn't call tichu. Note this
		// considers a tichu over grand.
		if (S$.tichu[left_table_num] != S$.tichu[right_table_num]) {
			return S$.tichu[left_table_num] ? SF.SYMBOL_DRAGON_RIGHT : SF.SYMBOL_DRAGON_LEFT;
		}
		if (S$.grand_tichu[left_table_num]) {
			return SF.SYMBOL_DRAGON_RIGHT;
		}
		if (S$.grand_tichu[right_table_num]) {
			return SF.SYMBOL_DRAGON_LEFT;
		}
		// No tichu calls. Pass the the player with fewer tricks.
		const taken_left = S$.taken_cards[left_table_num].length;
		const taken_right = S$.taken_cards[right_table_num].length;
		if (taken_left !== taken_right) {
			return taken_left > taken_right ? SF.SYMBOL_DRAGON_RIGHT : SF.SYMBOL_DRAGON_LEFT;
		}
		// Same number of cards taken. Could check what was played,
		// but for now just pass it right.
		return SF.SYMBOL_DRAGON_RIGHT;
	}

	CalculateTrade(table) {
		let best_score = -1000;
		let best_left = 0;
		let best_middle = 1;
		let best_right = 2;
		let rand_index = 0;
		
		let cards = S$.cards[table];
		let test_cards = [[], [] ,[]]
		let player_index = 0;
		let known_cards = {};
		for (let card of cards) {
			known_cards[card] = true;
		}
		for (let card = 0; card < SF.NUM_CARDS; card++) {
			if (!known_cards[card]) {
				test_cards[player_index].push(card);
			}
			if (test_cards[player_index].length === SF.HAND_SIZE) {
				player_index++;
				if (player_index === 3) {
					break;
				}
			}
		}
		let tichu_point_adjust = this.TichuPointAdjust(table);
		// Shuffle the cards.
		let num_test_hands = 100;
		if (this.is_easy_bot) {
			num_test_hands = 5;
		}
		this.ShufflePlayerCards(test_cards);
		let test_hands = [];
		for (let i = 0; i < num_test_hands; i++) {
			this.ShufflePlayerCards(test_cards);
			test_hands.push(SU.Clone(test_cards));
		}
		
		for (let left = 0; left < 14; left++) {
			for (let middle = 0; middle < 14; middle++) {
				for (let right = 0; right < 14; right++) {
					let left_val = cardNum(cards[left]);
					let right_val = cardNum(cards[right]);
					if (left !== middle && left !== right && middle !== right && left_val < 12 && right_val < 12) {
						const candidate_score = this.TestTrade(left, middle, right, cards, test_hands, tichu_point_adjust);
						if (candidate_score > best_score) {
							best_score = candidate_score;
							best_left = left;
							best_middle = middle;
							best_right = right;
						}
					}
				}
			}
		}
		let num_left = cardNum(cards[best_left]);
		let num_right = cardNum(cards[best_right]);
		let need_swap = false;
		if (num_left%2 == 1 && num_right%2 == 0) {
			// Swap even and odd so that even goes left.
			need_swap = true;
		} else if (num_left%2 === 0 && num_right%2 === 0 && num_left > num_right) {
			// Put the lower even on left.
			need_swap = true;			
		} else if (num_left%2 === 1 && num_right%2 === 1 && num_left < num_right) {
			// Put the lower odd on right.
			need_swap = true;			
		}
		if (need_swap) {
			[best_right, best_left] = [best_left, best_right];
		}
	  this.tier.ToggleTradeCards([cards[best_left], cards[best_middle], cards[best_right]]);
	}
	
	ShufflePlayerCards(test_cards) {
		for (let i = 0; i < 200; i++) {
			rand_index++;
			let source = rands[rand_index%num_rands]%3;
			let source_card = rands[rand_index%num_rands]%14;
			rand_index++;
			let target = rands[rand_index%num_rands]%3;
			let target_card = rands[rand_index%num_rands]%14;
			[test_cards[source][source_card], test_cards[target][target_card]] = [test_cards[target][target_card], test_cards[source][source_card]];
		}
		if (cardNum(test_cards[0, 0]) >= 10) {
			// Reduce the chance of passing higher cards to opponents.
			[test_cards[0][0], test_cards[0][1]] = [test_cards[0][1], test_cards[0][0]];
		}
		if (cardNum(test_cards[2, 0]) >= 10) {
			// Reduce the chance of passing higher cards to opponents.
			[test_cards[2][0], test_cards[2][1]] = [test_cards[2][1], test_cards[2][0]];
		}
	}
	
	TestTrade(left, middle, right, cards, test_hands, tichu_point_adjust) {
		let score = 0;
		for (let test_cards of test_hands) {
			score += this.TestTrade2(left, middle, right, cards, test_cards, tichu_point_adjust);
		}
		return score / test_hands.length;
	}
	TestTrade2(left, middle, right, cards, test_cards, tichu_point_adjust) {
		// For now just assume that the other players just trade
		// random cards. And so they effectively don't trade at
		// all.
		
		[test_cards[0][0], cards[left]] = [cards[left], test_cards[0][0]];
		[test_cards[1][0], cards[middle]] = [cards[middle], test_cards[1][0]];
		[test_cards[2][0], cards[right]] = [cards[right], test_cards[2][0]];
		
		let score = this.FastScoreFull(cards, test_cards, tichu_point_adjust);
		// Swap back.
		[test_cards[0][0], cards[left]] = [cards[left], test_cards[0][0]];
		[test_cards[1][0], cards[middle]] = [cards[middle], test_cards[1][0]];
		[test_cards[2][0], cards[right]] = [cards[right], test_cards[2][0]];
		
		return score;
	}
	
	// High-performance scoring of cards. Doesn't need to be perfect,
	// relative strength of the hands is good.
	// Note this is quite simple. It also doesn't handle flush bombs.
	FastScoreFull(cards, test_cards, tichu_point_adjust) {
		const dog_value = 0.8;
		let scores = [0, 0, 0, 0];
		let new_pair = this.FastScoreOne(cards);
		scores[0] += new_pair[0];
		if (new_pair[1]) scores[2] += dog_value;

		// Score each other player.
		for (let i = 0; i < test_cards.length; i++) {
			new_pair = this.FastScoreOne(test_cards[i]);
			scores[i+1] += new_pair[0];
			// Account for dog. +3 here to include the +1 of index 0 being offset 1.
			if (new_pair[1]) scores[plus3(i)] += dog_value;			
		}
		
		// Determine the relative order and estimate scores.
		let score_pairs = [];
		for (let i = 0; i < scores.length; i++) {
			score_pairs.push([scores[i], i]);
		}
    let score_pairs_sorted = score_pairs.sort(function(l, r) {
      return r[0] - l[0];  // Highest first.
    });
		// Give the first player 50 extra points for possible tichu, unless they have a point adjust.
		// Divide the rest of the 100 points 50/35/15/0.
		// And give 100 for the 1-2.
		let total_score = 0;
		if (score_pairs_sorted[0][1] + score_pairs_sorted[1][1] === 2) {
			// Team 1-2.
			total_score += 200;
		} else if (score_pairs_sorted[0][1] + score_pairs_sorted[1][1] === 4) {
			// Opponent 1-2.
			total_score -= 200;
		} else {
			// Assign points.
			let team = score_pairs_sorted[0][1] % 2 === 0 ? 1 : -1;
			total_score += 50 * team;  // Includes +50 for possible tichu.
			if (tichu_point_adjust[score_pairs_sorted[0][1]] === 0) {
				total_score += 50 * team;
			}
			team = score_pairs_sorted[1][1] % 2 === 0 ? 1 : -1;
			total_score += 35 * team;
			team = score_pairs_sorted[2][1] % 2 === 0 ? 1 : -1;
			total_score += 15 * team;
		}
		// Tichu point adjusts.
		for (let i = 0; i < 4; i++) {
			let team = score_pairs_sorted[i][1] % 2 === 0 ? 1 : -1;
			if (i === 0) {
				total_score += tichu_point_adjust[i] * team;
			} else {
				total_score -= tichu_point_adjust[i] * team;
			}
		}
		// Adjust by the hand scores for tiebreaker.
		total_score += (scores[0]-scores[1]+scores[2]-scores[3])/10;
		return total_score;
	}

	FastScoreOne(cards) {
		let score = 0;
		let dog = false;
		let approx_singletons = 0;
		working_counts.fill(0, 0, SF.HAND_SIZE+2);
		for (let card of cards) {
			switch(card) {
				case SF.ONE:
					score += 0.5;
					working_counts[1]++;
					break;
				case SF.DRAGON:
					score += 1;
					break;
				case SF.DOG:
					score -= 0.9;  // Sometimes dog doesn't lose control.
					dog = true;
					break;
				case SF.PHOENIX:
					score += 0.9;
					break;
				default:
					let num = cardNum(card);
					score += default_card_points[num];
					working_counts[num]++;
					approx_singletons++;
					break;
			}
		}
		let longest_straight = 0;
		let running_straight = 0;
		for (let i = 0; i < working_counts.length; i++) {
			if (working_counts[i] > 0) {
				running_straight++;
			} else {
				running_straight = 0;
			}
			if (running_straight >= 5 && running_straight > longest_straight) {
				longest_straight = running_straight;
			}
		}
		approx_singletons -= longest_straight-1;
		// Approx value of pairs, trips, full houses, and 4-bombs.
		for (let i = 0; i < working_counts.length; i++) {
			switch (working_counts[i]) {
				case 4:
					approx_singletons -= 5;
					break;
				case 3:
					approx_singletons -= 3;  // Average of 2 and 4 for full house.
					break;
				case 2:
					approx_singletons -= 1;
					break;					
			}
		}
		score -= approx_singletons;
		return [score, dog];
	}
	
	TichuPointAdjust(table) {
		let tichu_point_adjust = [0, 0, 0, 0];
		for (let i = 0; i < 4; i++) {
			if (S$.grand_tichu[i]) {
				tichu_point_adjust[(i-table+4)%4] += 200;
			} else if (S$.tichu[i]) {
				tichu_point_adjust[(i-table+4)%4] += 100;
			}
		}
		return tichu_point_adjust;
	}
	
	//
	// Simulation of playing out the hands.
	//
	
	CalculateBestPlay(table) {
		let table_cards = S$.cards[table];
		let last_trick = CardLogic.LastPlay(S$.trick);
		let plays_temp = CardLogic.LegalPlays(table_cards, last_trick, S$.wish);
		if (!plays_temp || plays_temp.length === 0) {
			error("unexpected error - can't play");
			this.tier.Pass();
			return;
		}
		if (this.tier.CanPass()) {
			plays_temp.push([]);
		}
		
		let starting_points = [0, 0, 0, 0];
		for (let i = 0; i < 4; i++) {
			starting_points[i] = this.ScoreCards(S$.taken_cards[i]);
		}
		let trick_points = 0;
		let dragon_played = false;
		if (S$.trick && S$.trick.length > 0) {
			for (let trick_cards of S$.trick) {
				trick_points += this.ScoreCards(trick_cards.cards);
				dragon_played |= CardLogic.ContainsCard(trick_cards.cards, SF.DRAGON)
			}
		}
		
		let play_pairs = this.PermuteWishPlays(plays_temp, table_cards, table);
		let tichu_calls = this.TichuPointAdjust(0);
		
		let num_hands = 200;
		if (this.is_easy_bot) {
			num_hands = 5;
		}		
		let hands = this.BuildTestHands(num_hands, table, table_cards);
		
		let scores = [];
		for (let i = 0; i < play_pairs.length; i++) {
			scores.push([]);
		}
		for (let run = 0; run < num_hands; run++) {
			for (let i = 0; i < play_pairs.length; i++) {
				let wish = S$.wish ? S$.wish : play_pairs[i].wish;
				let candidate_score = this.CalculatePlayScore(hands[run], play_pairs[i].play, table, wish, starting_points, trick_points, dragon_played, tichu_calls, last_trick);
				scores[i].push(candidate_score);
			}
		}
		// Create an estimation of the partner's hand power vs. opponents'.
		// Pick more pessimistic vs. optimistic results based on this information.
		// Don't need to include own call, since the cards are known.
		let tichu_balance = 0-tichu_calls[plus1(table)]+tichu_calls[plus2(table)]-tichu_calls[plus3(table)];
		for (let i = 0; i < 4; i++) {
			if (S$.cards[i].length === 0) {
				// Tichus are already made or broken;
				tichu_balance = 0;
				break;
			}
		}
		let result_pool_size = num_hands / 2;
		let result_pool_start = Math.floor(num_hands*0.15);
		if (tichu_balance < 0) {
			result_pool_start = Math.floor(num_hands*0.05);
		} else if (tichu_balance > 0) {
			result_pool_start = Math.floor(num_hands*0.35);
		}
		// Identify the best play.
		let best_play_score = -1000;
		let best_play = play_pairs[0];
		let best_length = -1;  // Just a tiebreak to speed things up.
		for (let i = 0; i < play_pairs.length; i++) {
	    scores[i] = scores[i].sort(function(l, r) {
	      return l - r;  // Lowest first.
	    });
			let total = 0;
			for (let z = result_pool_start; z < result_pool_start+result_pool_size; z++) {
				total += scores[i][z];
			}
			let average = total / result_pool_size;
			
		  log("GOT SCORE",average,CardLogic.PrintCards(play_pairs[i].play,play_pairs[i].wish));
			if (average > best_play_score || (average === best_play_score && play_pairs[i].play.length > best_length)) {
				best_play_score = average;
				best_play = play_pairs[i];
				best_length = play_pairs[i].play.length;
			}
		}
		log("--- BEST SCORE ---",best_play_score,CardLogic.PrintCards(best_play.play,best_play.wish));

		// Don't call yet if the hand is good but going to pass.s
		if (best_play.play.length > 0 && this.CheckTichuCall(table_cards, table, best_play_score, tichu_calls)) {
			// Add a delay after calling.
			return;
		}

		let wish = best_play.wish;
		if (wish === -1) {
			// Special case of no-wish.
			wish = SF.SYMBOL_NO_WISH;
		}
		if (best_play.play.length === 0) {
			this.tier.Pass();
		} else {
			if (wish !== undefined) {
        this.tier.choice_one = wish;
			}
			this.tier.Play(undefined, best_play.play);
		}
	}
	
	BuildTestHands(num_hands, table, table_cards) {
		let raw_num_hands = num_hands * 10;
		let hand = this.GenerateFreshHand(table, table_cards);
		let hands = [hand];
		for (let i = 1; i < raw_num_hands; i++) {
			hands.push(this.PermuteHand(table, hands[i-1]));
		}
		this.FixPassedCards(table, hands);
		this.FixOne(table, hands);
		let scored_hands = [];
		for (let hand of hands) {
			let score = 0;
			for (let i = 1; i <= 3; i++) {
				score += this.FastScoreOne(hand[(table+i)%4]);
			}
			scored_hands.push([hand, score])
	    scored_hands = scored_hands.sort(function(l, r) {
	      return r[1] - l[1];  // Highest first.
	    });
		}
		let final_hands = [];
		for (let i = 0; i < num_hands; i++) {
			final_hands.push(scored_hands[i][0]);
		}
		return final_hands;
	}
	
	CheckTichuCall(table_cards, table, best_play_score, tichu_calls) {
		if (table_cards.length !== SF.HAND_SIZE) {
			return false;
		}
		if (tichu_calls[table] === 0 && tichu_calls[plus2(table)] === 0) {
			let threshold = kTichuCallAdvantage;
			if (tichu_calls[plus1(table)] !== 0 || tichu_calls[plus3(table)] !== 0) {
				threshold = kTichuOverallCallAdvantage;
			}
			if (best_play_score > threshold) {
				this.tier.ToggleTichu();
				return true;
			}
		}
		return false;
	}
	
	ScoreCards(cards) {
		if (!cards || cards.length === 0) {
			return 0;
		}
		let score = 0;
		for (let card of cards) {
			if (card == SF.PHOENIX || card >= SF.PHOENIX_RANGE) {
				score -= 25;
			} else if (card == SF.DRAGON) {
				score += 25;
			} else {
				let card_str = cardStr(card);
				if (card_str == 'K') {
					score += 10;
				} else if (card_str == '10') {
					score += 10;
				} else if (card_str == '5') {
					score += 5;
				}
			}
		}
		return score;
	}	
	
	// Returns true if the simulated play is over.
	CheckEnd(turn, cards, players_out, players_out_order) {
		if (cards[turn].length === 0 && !players_out[turn]) {
			players_out[turn] = true;
			players_out_order.push(turn);
			if (players_out[plus2(turn)]) {
				// 1-2.
				return true;
			}
			if (players_out_order.length >= 3) {
				return true;
			}
		}
		return false;
	}
	
	CalculateEndScore(table, last_player, cards, players_out, players_out_order, taken_points, tichu_calls) {
		let first_out = players_out_order[0];
		let tichu_point_adjust = 0;
		for (let i = 0; i < 4; i++) {
			if (tichu_calls[i] !== 0) {
				let polarity = table % 2 === i % 2 ? 1 : -1;
				if (first_out === i) {
					tichu_point_adjust += tichu_calls[i] * polarity;  // Won tichu.
				} else {
					tichu_point_adjust -= tichu_calls[i] * polarity;  // Missed tichu.
				}
			}
		}
		
		if (players_out_order.length === 2) {
			// 1-2.
			if (players_out[table] && players_out[plus2(table)]) {
				return 200 + tichu_point_adjust;				
			} else {
				return -200 + tichu_point_adjust;
			}
		}
		
		let last_out = -1;
		for (let i = 0; i < 4; i++) {
			if (!players_out[i]) {
				last_out = i;
				break;
			}
		}
		// Send the points from the last player.
		taken_points[first_out] += taken_points[last_out];  // Give taken cards to first out.
		taken_points[last_out] = 0;
		taken_points[plus1(last_out)] += this.ScoreCards(cards[last_out]);  // Give hand to opponents.

	  let our_points = taken_points[table] + taken_points[plus2(table)];
	  let their_points = taken_points[plus1(table)] + taken_points[plus3(table)];
		return our_points - their_points + tichu_point_adjust;
	}
	
	// Returns an expected value for this play.
	CalculatePlayScore(cards_in, play, table, test_wish, starting_points, orig_trick_points, dragon_played, tichu_calls, last_trick) {
		let bombed = false;
		// Strategy: play out the entire hand, estimating plays, and generate scores.
		if (test_wish === -1) {
			// No-wish wish.
			test_wish = undefined;
		}
		let cards = [];
		let players_out = [false, false, false, false];
		let players_out_order = [];
		for (let i = 0; i < 4; i++) {
			cards.push(cards_in[i].slice());  // Copy.
			if (cards[i].length === 0) {
				players_out[i] = true;
				players_out_order.push(i);  // Order fixed below.
			}
		}
		if (players_out_order.length > 1 && players_out_order[1] === S$.first_out) {
			// No more than two players can be out. Correct the first one out if needed.
			[players_out_order[1], players_out_order[0]] = [players_out_order[0], players_out_order[1]];
		}
		let turn = table;
		
		let taken_points = starting_points.slice();
		let active_points = orig_trick_points + this.ScoreCards(play);
		
		let passes = S$.num_passes;
		let last_play = null;
		let last_player = null;
		let last_shape = null;
		if (play.length === 0) {
			passes++;
			last_player = last_trick.table;
			last_play = last_trick.cards;
			last_shape = last_trick;
		} else {
			passes = 0;
			last_play = play;
			last_player = turn;
		  last_shape = CardLogic.GetShape(play, last_trick);
			last_shape.cards = last_play.slice();
			bombed |= last_shape.shape === SF.SHAPE_FLUSHBOMB || last_shape.shape === SF.SHAPE_4BOMB;		
			dragon_played |= CardLogic.ContainsCard(play, SF.DRAGON)
			cards[turn] = CardLogic.RemoveCards(cards[turn], play);				
		}
		const max_turns_overflow = 500;
		for (let i = 0; i < max_turns_overflow; i++) {
			if (this.CheckEnd(turn, cards, players_out, players_out_order)) {
				this.UpdateTakenPoints(bombed, taken_points, last_player, tichu_calls, players_out, cards, active_points, dragon_played);
				return this.CalculateEndScore(table, last_player, cards, players_out, players_out_order, taken_points, tichu_calls);
			}
			// Calculate the next play.
			// First update the turn.
			if (play === [SF.DOG]) {
				turn = plus2(turn);
				passes = 3;
			} else {
				turn = plus1(turn);
			}
			// Go to the next player with cards.
			for (let x = 0; x < 4; x++) {  // Infitite loop protect.
				if (cards[turn].length === 0) {
					turn = plus1(turn);
					passes++;
				}
			}
			
			if (passes >= 3) {
				// Came back around. Collect cards and play fresh.
				this.UpdateTakenPoints(bombed, taken_points, last_player, tichu_calls, players_out, cards, active_points, dragon_played);
				active_points = 0;
				last_play = null;
				last_shape = null;
				dragon_played = false;
				bombed = false;
			}
			let legal_plays = CardLogic.LegalPlays(cards[turn], last_shape, /*wish=*/test_wish);
			let must_play = passes >= 3 || (test_wish !== undefined && legal_plays.length >= 1);
			if (legal_plays.length === 0 || (!must_play&&(passes < 3 && last_player === plus2(turn)))) {	
				// Estimate not overplaying the partner.
				passes++;
			} else {
				//let play = legal_plays[rands[(rand_index++)%num_rands]%legal_plays.length];  // Random version.
				// Need to estimate what the next player would play. Pick the largest group
				// with a card with value below 10.
				/*
				let play = null;
				let high_min = 999;
				let low_min = 999;
				let longest = -1;
				
				for (let candidate of legal_plays) {
				  let test_shape = CardLogic.GetShape(candidate, last_shape);
					let value = test_shape.value;
					let special = candidate.length === 1 && (candidate[0] >= SF.PHOENIX_RANGE || candidate[0] == SF.PHOENIX || candidate[0] == SF.DRAGON)
					// !value for dog.
					if (!value || test_shape.shape === SF.SHAPE_FLUSHBOMB || test_shape.shape === SF.SHAPE_4BOMB || special) {
						value = 45;
					}
					if (value < 10 && (candidate.length > longest || (candidate.length === longest && value < low_min))) {
						low_min = value;
						longest = candidate.length;
						play = candidate;
					}
					if (value < high_min && play === null) {
						// Backup - play the lowest high shape.
						high_min = value;
						play = candidate;
					}
				}
				if (low_min === 999) low_min = high_min;
				let pass_estimate = rands[(rand_index++)%num_rands]%low_min > 9;
				*/
				//let pass_estimate = false;
				
				let play = legal_plays[rands[(rand_index++)%num_rands]%legal_plays.length];
				let pass_estimate = rands[(rand_index++)%num_rands]%3 === 0;
				
				if (!must_play && pass_estimate) {
					// Pass.
					passes++;
				} else {
					if (test_wish !== undefined && CardLogic.WishFilter(play, test_wish).length > 0) {
						// Wish is satisfied.
						test_wish = undefined;
					}
					dragon_played |= CardLogic.ContainsCard(play, SF.DRAGON)
				  last_shape = CardLogic.GetShape(play, last_shape);
					last_shape.cards = play.slice();
					bombed |= last_shape.shape === SF.SHAPE_FLUSHBOMB || last_shape.shape === SF.SHAPE_4BOMB;
					last_player = turn;
					last_play = play;
					active_points += this.ScoreCards(play);
					passes = 0;
					cards[turn] = CardLogic.RemoveCards(cards[turn], play);
				}
			}
		}
		error("unexpected: play calculation overflow");
		return -500;
	}
	
	UpdateTakenPoints(bombed, taken_points, last_player, tichu_calls, players_out, cards, active_points, dragon_played) {
		if (bombed || !dragon_played) {
			taken_points[last_player] += active_points;
			return;
		}
		let left_table_num = plus1(last_player);
		let right_table_num = plus3(last_player);
		let target_table = null;
		if (players_out[right_table_num]) {
			target_table = left_table_num;
		} else if (players_out[left_table_num]) {
			target_table = right_table_num;
		} else if (tichu_calls[left_table_num] > tichu_calls[right_table_num]) {
			target_table = right_table_num;
		} else if (tichu_calls[right_table_num] > tichu_calls[left_table_num]) {
			target_table = left_table_num;
		} else if (cards[left_table_num] > cards[right_table_num]) {
			target_table = left_table_num;
		} else {
			target_table = right_table_num;
		}
		taken_points[target_table] += active_points;
	}
	
	// Returns a random hand based on the known cards.
	GenerateFreshHand(table, table_cards) {
		let cards_in_hands = {};
		for (let tableoff = 1; tableoff <= 3; tableoff++) {
			for (let card of S$.cards[(table+tableoff)%4]) {
				cards_in_hands[card] = true;
			}
		}
		/*
		for (let taken_group of S$.taken_cards) {
			for (let card of taken_group) {
				known_cards[card] = true;
			}
		}
		cards[table] = S$.cards[table].slice();  // Copy;
		for (let card of cards[table]) {
			known_cards[card] = true;
		}
		*/
		let cards = [[],[],[],[]];
		let working_table = plus1(table);
		for (let card = 0; card < SF.NUM_CARDS; card++) {
			while (cards[working_table].length >= S$.cards[working_table].length) {
				working_table = plus1(working_table);
			}
			if (cards_in_hands[card]) {
				cards[working_table].push(card);
			}
		}
		cards[table] = table_cards.slice();
		this.ScrambleHand(table, cards);
		return cards;
	}
	// Moves cards around for all hands except the specified table.
	ScrambleHand(table, cards) {
		for (let i = 0; i < 100; i++) {
			let source = (table+rands[(rand_index++)%num_rands]%3+1)%4;
			let target = (table+rands[(rand_index++)%num_rands]%3+1)%4;
			if (cards[source].length > 0 && cards[target].length > 0) {
				let sourceindex = rands[(rand_index++)%num_rands]%cards[source].length;
				let targetindex = rands[(rand_index++)%num_rands]%cards[target].length;
				[cards[source][sourceindex], cards[target][targetindex]] = [cards[target][targetindex], cards[source][sourceindex]];
			}
		}
	}
	// Generates another hand based on the provided hand.
	PermuteHand(table, prior_hand) {
		let cards = [];
		for (let i = 0; i < prior_hand.length; i++) {
			cards.push(prior_hand[i].slice());
		}
		this.ScrambleHand(table, cards);
		return cards;
	}
		
	// Moves the passed cards to the known locations.
	FixPassedCards(table, hands) {
		// Scan the cards. Place passed cards if they're found.
    let passes_raw = S$$.orig_passed_cards[table];
		// Passes is [card, player] pairs.
		let passes = [[passes_raw[0], plus1(table)], [passes_raw[1], plus2(table)], [passes_raw[2], plus3(table)]];
		for (let hand of hands) {
			for (let group of hand) {
				for (let i = 0; i < group.length; i++) {
					if (group[i] === passes[0][0]) {
						// Swap this card with the first in the target group.
						[hand[passes[0][1]][0], group[i]] = [group[i], hand[passes[0][1]][0]];
					}
					if (group[i] === passes[1][0]) {
						[hand[passes[1][1]][0], group[i]] = [group[i], hand[passes[1][1]][0]];
					}
					if (group[i] === passes[2][0]) {
						[hand[passes[2][1]][0], group[i]] = [group[i], hand[passes[2][1]][0]];
					}
				}
			}
		}
	}
	
	// If the ONE is still held, give it to the player that started with it.
	FixOne(table, hands) {
		let one_is_held = false;  // Held by another player.
		for (let i = 1; i <= 3; i++) {
			for (let card of hands[0][(table+i)%4]) {
				if (card === SF.ONE) {
					one_is_held = true;
					break;  // Minor break for simplicity.
				}
			}
		}
		if (!one_is_held) {
			return;
		}
		let one_holder = this.GetFirstPlayer();
		// Move all the ONEs to the holder. Swap the second cards out of respect to fixed passed cards.
		for (let hand of hands) {
			for (let z = 1; z <= 3; z++) {
				let check_table = (table+z)%4;
				if (check_table !== one_holder) {
					let cards = hand[check_table];
					for (let i = 0; i < cards.length; i++) {
						if (cards[i] === SF.ONE) {
							// Swap with where the ONE should be.
							[hand[check_table][i], hand[one_holder][1]] = [hand[one_holder][1], hand[check_table][i]];
							break;  // Minor break for simplicity.
						}
					}
				}
			}
		}
	}
	
	// Returns the first table. They have the ONE.
	GetFirstPlayer() {
		if (S$.trick_history && S$.trick_history.length > 0) {
			return S$.trick_history[0][0].table;
		}
		if (S$.trick && S$.trick.length > 0) {
			return S$.trick[0].table;
		}
		return S$.active_table;	
	}	
		
	// Expand any plays with a ONE in it to all the one wish options.
	PermuteWishPlays(plays, table_cards, table) {
		let play_pairs = [];
		for (let play of plays) {
			if (CardLogic.ContainsCard(play, SF.ONE)) {
				for (let i = -1; i < SF.SUIT_SIZE; i++) {
					play_pairs.push({play: play, wish: i});
				}
			} else {
				play_pairs.push({play: play, wish: undefined});
			}
		}
		return play_pairs;
		/*
		let passed_to_partner = S$$.orig_passed_cards[table][1];
		let play_pairs = [];
		for (let play of plays) {
			if (CardLogic.ContainsCard(play, SF.ONE)) {
				for (let i = -1; i < SF.SUIT_SIZE; i++) {
					let holding_value = false;
					// Don't wish a card being held, or passed to partner.
					for (let card of table_cards) {
						if (i+2 === cardNum(card)) {
							holding_value = true;
						}
					}
					holding_value |= i+2 === cardNum(passed_to_partner);
					if (!holding_value) {
						play_pairs.push({play: play, wish: i});
					}
				}
			} else {
				play_pairs.push({play: play, wish: undefined});
			}
		}
		return play_pairs;
		*/
	}

};


// Dialog for creating a bot.
Gichu.AiWindow = class {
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
  render() {
    SU.displayBorder('Add a Bot', this.context, SF.SYMBOL_BOT);
    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 150, 80, buttx, this.teardown.bind(this));

    SB.add(100, 250, SB.imgText("Easy Bot", 20, 230),
        this.AddEasyBot.bind(this));		
    SB.add(100, 300, SB.imgText("Hard Bot", 20, 230),
        this.AddHardBot.bind(this));		
    SB.add(100, 350, SB.imgText("Debug Bot", 20, 230),
        this.AddDebugBot.bind(this));
				
		SU.wrapText(this.context, "How to use a bot:\n\nClicking one of the buttons below will create a new browser window with a bot player. Move the bot to a seat. They will play that seat. Switch back to your main window to play your original seat.", 100, 100, 600, 20, SF.FONT_L, '#AAA', 'left')
		SU.text(this.context, "For newer players. Bot names start with 'E'.", 360, 272, 20, SF.FONT_L, '#AAA', 'left')
		SU.text(this.context, "For more experienced players. Names start with 'H'.", 360, 322, 20, SF.FONT_L, '#AAA', 'left')
		SU.text(this.context, "A hard bot that also shows the cards in hand. Names start with 'D'.", 360, 372, 20, SF.FONT_L, '#AAA', 'left')
  }
	AddEasyBot() {
		this.AddBot('E');
	}
	AddHardBot() {
		this.AddBot('H');
	}
	AddDebugBot() {
		this.AddBot('D');
	}
	AddBot(first_letter) {
		Math.seedrandom(new Date());
		let bot_name = first_letter;
		for (let i = 0; i < 4; i++) {
			let rand = Math.floor(Math.random()*36);
			if (rand >= 26) {
				bot_name += rand - 26;
			} else {
				bot_name += String.fromCharCode('A'.charCodeAt() + rand);
			}
		}
		let url = window.location.href;
		let question_mark = url.indexOf('?');
		url = url.substring(0, question_mark) + '?' + "table=" + S$.table_name + "&bot=" + bot_name;
    window.open(url, "_blank");
		this.teardown();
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
        error('unrecognized key pressed in AiWindow: ' + key);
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

					
					
					/*
					for (let card of candidate) {
						let num = cardNum(card);
						if (num < 10 && (candidate.length > longest || (candidate.length === longest && num < low_min))) {
							low_min = num;
							longest = candidate.length;
							play = candidate;
						}
						if (num < high_min && play === null) {
							// Backup - play the lowest high card as singleton.
							high_min = num;
							play = candidate;
						}
					}
					*/
				
/*				
				let lowest = 999;
				log("start")
				if (legal_plays.length > 0) {
					for (let play of legal_plays) {
					  let test_shape = CardLogic.GetShape(play, last_shape);
						let value = test_shape.value;
						let phoenix = play.length === 1 && (play[0] >= SF.PHOENIX_RANGE || play[0] == SF.PHOENIX)
						if (phoenix && legal_plays.length === 1) log ("PHOENIX")
						if (test_shape.shape === SF.SHAPE_FLUSHBOMB || test_shape.shape === SF.SHAPE_4BOMB || phoenix) {
							value = 45;
						}
						if (value < lowest) lowest = value;
					}
				}
				if (lowest > 45) lowest = 45;
				let likely_pass = rands[(rand_index++)%num_rands]%lowest > 9;
				log("pass",likely_pass,lowest,rands[(rand_index-1)%num_rands])
				*/
/*
				for (let candidate of legal_plays) {
					for (let card of candidate) {
						let num = cardNum(card);
						if (num < 10 && (candidate.length > longest || (candidate.length === longest && num < low_min))) {
							low_min = num;
							longest = candidate.length;
							play = candidate;
						}
						if (num < high_min && play === null) {
							// Backup - play the lowest high card as singleton.
							high_min = num;
							play = candidate;
						}
					}
				}
				*/			