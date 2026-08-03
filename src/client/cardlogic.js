/*
 * Tichu card logic (like what defines a bomb, phoenix, etc...).
 */
(function() {

CardLogic = class {
  // Returns true if cards contains card.
  // Phoenix matches casted phoenix as well.
  static ContainsCard(cards, card, skip_phoenix_cast) {
    for (let x of cards) {
      if (x === card) {
        return true;
      }
      // Requested phoenix card, allow casted phoenix.
      if (card === SF.PHOENIX && !skip_phoenix_cast && x >= SF.PHOENIX_RANGE) {
        return true;
      }
    }
    return false;
  }

  // Retuns the cards, with cards removed.
  // Phoenix matches casted phoenix as well.
  static RemoveCards(cards, removals) {
    return cards.filter(function(card) {  // filter() needs true to keep it.
      for (let removal of removals) {
        if (removal === card) {
          return false;
        }
        if (removal >= SF.PHOENIX_RANGE && card === SF.PHOENIX) {
          return false;
        }
        if (removal === SF.PHOENIX && card >= SF.PHOENIX_RANGE) {
          return false;
        }
      }
      return true;
    });
  }

  // Puts the phoenix into a specific numerical form, in its own suit.
  static CastPhoenix(cards_in, phoenix_card_value) {
    let result = cards_in.slice();  // Copy.
    for (let i = 0; i < result.length; i++) {
      if (result[i] === SF.PHOENIX) {
        result[i] = SF.PHOENIX_RANGE + phoenix_card_value;
      }
    }
    return result;
  }
	
	// Valid phoenix values based on the current play and card selections.
	static ValidPhoenixValues(cards, last_play) {
		let valid_values = [];
		if (cards.length === 1 && cards[0] === SF.PHOENIX) {
			for (let i = 0; i < SF.SUIT_SIZE; i++) valid_values.push(i);
			return valid_values;
		}
    for (let i = 0; i < SF.SUIT_SIZE; i++) {
      let test_cards = CardLogic.CastPhoenix(cards, i);
      let test_shape = CardLogic.GetShape(test_cards);
      if (test_shape.shape !== SF.SHAPE_INVALID) {
				if (last_play === null || last_play.value === undefined || test_shape.value > last_play.value) {
          valid_values.push(i);
				}
      }
    }
		return valid_values;
	}

  // Get the last play in this list of tricks.
  static LastPlay(trick) {
    if (!trick || trick.length === 0) {
      return null;
    }
    for (let i = trick.length - 1; i >= 0; i--) {
      let play = trick[i];
      if (play.cards && play.cards.length > 0) {
        return play;
      }
    }
    return null;
  }

  // Intuitive card sorting.
  static CardSortFunction(left, right) {
    let left_special = left >= SF.DOG && left <= SF.DRAGON;
    let right_special = right >= SF.DOG && right <= SF.DRAGON;
    if (!left_special && !right_special) {
      // Both cards are not special.
      // Use number then suit ordering.
      let left_num = cardNum(left);
      let right_num = cardNum(right);
      if (left_num != right_num) {
        return right_num - left_num;
      }
      let left_suit = cardSuit(left);
      let right_suit = cardSuit(right);
      return right_suit - left_suit;
    }
    // Special cards involved. Need to deal with the phoenix range too.
    // Put the dog and 1 below the normal cards.
    if (left == SF.DOG) left = -2;
    if (right == SF.DOG) right = -2;
    if (left == SF.ONE) left = -1;
    if (right == SF.ONE) right = -1;
    if (left == SF.PHOENIX) left = 300;
    if (right == SF.PHOENIX) right = 300;
    if (left == SF.DRAGON) left = 400;
    if (right == SF.DRAGON) right = 400;
    // Now can just use the numerical orders.
    // Dragon and phoenix are above normal cards. Dog and one are below.
    return right - left;
  }

  static SortCards(cards) {
		cards = cards.sort(CardLogic.CardSortFunction);
    if (localStorage[SF.LOCALSTORAGE_REVERSE_SORT]) {
      cards = cards.reverse();
    }
    return cards;
  }

  // Returns the unique card values, and counts. Sorted low to high.
  static GetValues(cards) {
    let map = {};  // A true map would probably be better here.
    for (let card of cards) {
      if (!map[cardNum(card)]) {
        map[cardNum(card)] = [1, [card]];
      } else {
        map[cardNum(card)][0]++;
        map[cardNum(card)][1].push(card);
      }
    }
    let values = [];
    for (let obj in map) {
      values.push(
          {value: parseInt(obj, 10), count: map[obj][0], cards: map[obj][1]});
    }
    return values.sort(function(left, right) {
      return left.value - right.value;
    });
  }

  static AvailableBombs(cards) {
		let bombs = [];
    // Check 4-bombs.
    let values = CardLogic.GetValues(cards);
    for (let value of values) {
      if ((value.count == 4 &&
           !CardLogic.ContainsCard(value.cards, SF.PHOENIX)) ||
          value.count >= 5) {  // Phoenix probably wouldn't show up as a value
                               // here, but just in case.
				bombs.push(value.cards);
      }
    }
    // Check flush bombs.
    // Sort lowest first.
    cards = cards.sort(function(left, right) {
      return left - right;
    });
    // Take advantage of the fact that suits are consecutive
    // in the card numbers.
    let best_length = 1;
    for (let i = 1; i < cards.length; i++) {
      // Check if they are consecutive numbers and same suits.
      if (cards[i] - 1 === cards[i - 1] &&
          cardSuit(cards[i]) === cardSuit(cards[i - 1])) {
        best_length++;
      } else {
        best_length = 1;
      }
      if (best_length >= 5) {
				// Permutations can be handled by adding the new
				// combinations allowed by this top number.
				for (let candidate_length = best_length; candidate_length >= 5; candidate_length--) {
					// Add the bomb combination.
					let bomb = [];
					for (let z = 0; z < candidate_length; z++) {
						bomb.push(cards[i-z]);
					}
					bombs.push(bomb);
				}
      }
    }
    return bombs;
  }

  // Returns the playable form of these cards, or invalid.
  // Plus any shape-specific data.
  // Note the phoenix needs to be given a value here to be part of a shape.
  static GetShape(cards, last_play) {
    let data = {shape: SF.SHAPE_INVALID};
    let values = CardLogic.GetValues(cards);
    // Dog.
    if (cards.length === 1 && cards[0] === SF.DOG) {
      data.shape = SF.SHAPE_DOG;
      return data;
    }

    // Same card values.
    if (values.length === 1) {
      data.value = values[0].value;
      switch (cards.length) {
        case 1:
          data.shape = SF.SHAPE_SINGLE;
			    // Fix the singleton phoenix.
			    if (cards[0] === SF.PHOENIX) {
			      if (last_play === null || last_play.value === undefined) {
			        data.value = 1.5;
			      } else if (last_play.value === 99) {
			        data.value = 1.5; // Cannot beat Dragon.
			      } else {
			        data.value = last_play.value + 0.5;
			      }
			    }
          return data;
        case 2:
          data.shape = SF.SHAPE_PAIR;
          return data;
        case 3:
          data.shape = SF.SHAPE_TRIPS;
          return data;
        case 4:
          if (!CardLogic.ContainsCard(cards, SF.PHOENIX)) {
            data.shape = SF.SHAPE_4BOMB;
            return data;
          }
      }
    }

    // Full house.
    if (values.length === 2 &&
        (values[0].count === 2 || values[0].count === 3) &&
        cards.length === 5) {
      data.shape = SF.SHAPE_HOUSE;
      // Determine higher value for a full house ("over").
      if (values[0].count === 3) {
        data.value = values[0].value;
      } else {
        data.value = values[1].value;
      }
      return data;
    }

    // SHAPE_CONSEC, SHAPE_STRAIGHT and SHAPE_FLUSHBOMB remain.
    // Determine if the values are consecutive and same in number.
    for (let i = 1; i < values.length; i++) {
      if (values[i].count !== values[i - 1].count) {
        // Different number of cards. Return invalid.
        return data;
      }
      if (values[i].value - 1 !== values[i - 1].value) {
        // Not consecutive. Return invalid.
        return data;
      }
    }
    // Consecutive pairs. (non-consecutive are weeded out above)
    if (values[0].count === 2) {
      data.shape = SF.SHAPE_CONSEC;
      data.value = values[values.length - 1].value;  // Highest value.
      data.length = values.length;
      return data;
    }
    if (values.length < 5) {
      // Too short for a straight.
      return data;
    }
    // SHAPE_STRAIGHT and SHAPE_FLUSHBOMB. Check suits for a flushbomb.
    let all_same_suit = true;
    for (let i = 1; i < cards.length; i++) {
      if (cardSuit(cards[i]) !== cardSuit(cards[i - 1])) {
        all_same_suit = false;
        break;
      }
    }
    data.shape = all_same_suit ? SF.SHAPE_FLUSHBOMB : SF.SHAPE_STRAIGHT;
    data.length = values.length;
    data.value = values[values.length - 1].value;
    return data;
  }
	
	// Returns and error message on the shape fit. Returns empty string if none.
	static CheckShapesAndFit(cards, shape, last_play) {
		if (shape.shape === SF.SHAPE_INVALID) {
			return 'Invalid shape';
		}
		if (last_play !== null) {
	    if (shape.shape === SF.SHAPE_4BOMB ||
	        shape.shape === SF.SHAPE_FLUSHBOMB) {
	      // Check bomb legality.
	      if (shape.shape === SF.SHAPE_4BOMB &&
	          last_play.shape === SF.SHAPE_FLUSHBOMB) {
	        return 'Smaller bomb';
	      }
	      if (shape.shape === SF.SHAPE_FLUSHBOMB &&
	          last_play.shape === SF.SHAPE_FLUSHBOMB &&
	          last_play.length > shape.length) {
	        return 'Shorter bomb';
	      }
	      if ((last_play.shape === SF.SHAPE_FLUSHBOMB ||
	           last_play.shape === SF.SHAPE_4BOMB) &&
	          shape.value <= last_play.value && (!shape.length || shape.length <= last_play.length)) {
	        return 'Weaker bomb';
	      }
	    } else {
	      if (last_play.shape !== shape.shape) {
	        return 'Wrong shape';
	      }
	      if (last_play.length && last_play.length !== shape.length) {
	        return 'Wrong length';
	      }
	      if (last_play.value && last_play.value >= shape.value) {
	        return 'Weak play';
	      }
	    }
		}
		
    if (cards.length !== 1 &&
        (CardLogic.ContainsCard(cards, SF.DRAGON) ||
         CardLogic.ContainsCard(cards, SF.DOG))) {
      return 'Can\'t combine';
    }
    if (CardLogic.ContainsCard(cards, SF.ONE) &&
        shape.shape !== SF.SHAPE_STRAIGHT &&
        shape.shape !== SF.SHAPE_SINGLE) {
			return 'Invalid Mahjong';
    }
	}

  // If the wish is specified, only return the group if the wish is present.
  static WishFilter(cards, wish) {
    if (wish === null) {
      return cards;
    }
    let satisfies_wish = false;
    const wish_num = cardNum(wish);
    for (let card of cards) {
      // No phoenix to satisfy the wish.
      if (cardNum(card) === wish_num && card < SF.DOG) {
        satisfies_wish = true;
        break;
      }
    }
    if (satisfies_wish) {
      return cards;
    }
    return [];
  }

  // Returns a list of cards that can be played on the given play (if any).
  // This is going to be a bit messy... may be unavoidable.
  // If 'wish_card_value' is specified, only results with that value
  // (non-phoenix) can be returned.
  static LegalPlayCards(cards, last_play, wish /*wish_card_value*/) {
    let results = new Set();
    //if (!last_play) {
      // No shape to follow. Everything is legal.
			// Unless there's a wish, and then wish-legal shapes are allowed.
			let legal_plays = CardLogic.LegalPlays(cards, last_play, wish, /*playable_cards=*/true);
			for (let group of legal_plays) {
				for (let card of group) {
	        if (card >= SF.PHOENIX_RANGE) {
						results.add(SF.PHOENIX);
					} else {
						results.add(card);
					}
				}
			}
      //for (let card of cards) {
      //  CardLogic.WishFilter([card], wish).forEach(results.add, results);
      //}
      return results;
//    }
		/*
    const last_shape = last_play.shape;
    const last_value = last_play.value;
    const last_length = last_play.length;

log("CARDS",SU.S(cards))
    if (CardLogic.ContainsCard(cards, SF.PHOENIX, / *skip_phoenix_cast* / true)) {
      // Phoenix can be any non-bomb value.
      // The easiest way to deal with the phoenix is probably to test each
      // of it's potential values. Need to represent it in a unique suit.
			log("phoenix")
      for (let i = 0; i < SF.SUIT_SIZE; i++) {
        let test_cards = CardLogic.CastPhoenix(cards, i);
        let test_results =
            CardLogic.LegalPlayCards(test_cards, last_play, wish);
        test_results.forEach(results.add, results);
      }
      // Restore the phoenix if selected.
      for (var it = results.values(), val = null; val = it.next().value;) {
				log("CHeck",val)
        if (val >= SF.PHOENIX_RANGE) {
				log("CHeck2",val)
          results.delete(val);
          results.add(SF.PHOENIX);
        }
      }
      return results;
    }

    //
    // Analysis.
    // There is a shape if we got here. Need to match the shape.
    //
    let values = CardLogic.GetValues(cards);
    switch (last_shape) {
      case SF.SHAPE_SINGLE: {
        for (let card of cards) {
          if ((card >= SF.PHOENIX_RANGE && last_play.cards[0] !== SF.DRAGON) ||
              (card < SF.PHOENIX_RANGE && cardNum(card) > last_value)) {
            CardLogic.WishFilter([card], wish).forEach(results.add, results);
          }
        }
        break;
      }
      case SF.SHAPE_PAIR: {
        for (let value of values) {
          if (value.value > last_value && value.count >= 2) {
            CardLogic.WishFilter(value.cards, wish)
                .forEach(results.add, results);
          }
        }
        break;
      }
      case SF.SHAPE_TRIPS: {
        for (let value of values) {
          if (value.value > last_value && value.count >= 3) {
            CardLogic.WishFilter(value.cards, wish)
                .forEach(results.add, results);
          }
        }
        break;
      }
      // No case for 4-of-a-kind. See bombs below.
      case SF.SHAPE_HOUSE: {
        let trips = [];
        let pairs = [];
        for (let value of values) {
          if (value.value > last_value && value.count >= 3) {
            trips.push(value.cards);
          }
        }
        for (let value of values) {
          if (value.count >= 2) {
            pairs.push(value.cards);
          }
        }
        for (let trip of trips) {
          for (let pair of pairs) {
            if (cardNum(trip[0]) != cardNum(pair[0])) {
              CardLogic.WishFilter(trip.concat(pair), wish)
                  .forEach(results.add, results);
            }
          }
        }
        break;
      }
      case SF.SHAPE_CONSEC: {
        // Need to match the length.
        let len = 0;
        for (let i = 1; i < values.length; i++) {
          let value = values[i];
          let prior_value = values[i - 1];
          if (value.count >= 2 && prior_value.count >= 2 &&
              value.value - 1 == prior_value.value) {
            if (len === 0) {
              len = 2;
            } else {
              len++;
            }
          } else {
            len = 0;
          }
          if (len >= last_length && value.value > last_value) {
            // Found a consecutive match.
            let candidate = [];
            for (let x = 0; x < last_length; x++) {
              candidate = candidate.concat(values[i - x].cards);
            }
            CardLogic.WishFilter(candidate, wish).forEach(results.add, results);
          }
        }
        break;
      }
      case SF.SHAPE_STRAIGHT: {
        // Similar to above.
        let len = 1;
        for (let i = 1; i < values.length; i++) {
          if (values[i].value - 1 == values[i - 1].value) {
            len++;
          } else {
            len = 1;
          }
          if (len >= last_length && values[i].value > last_value) {
            // Found a consecutive match.
            let candidate = [];
            for (let x = 0; x < last_length; x++) {
              candidate = candidate.concat(values[i - x].cards);
            }
            CardLogic.WishFilter(candidate, wish).forEach(results.add, results);
          }
        }
        break;
      }
      default:
        // Handle bombs below.
    }
    // Bombs are a little tricky.
    // 4-bombs are allowed. Unless they have phoenix.
    //    And unless a higher bomb has been played.
    // 5-bombs are allowed (don't need to check phoenix since it's a different
    // suit)
    //    Unless a higher bomb has been played.
    // Detection logic is similar to ContainsBomb().

    // Check 4-bombs.
    for (let value of values) {
      if ((value.count == 4 &&
           !CardLogic.ContainsCard(value.cards, SF.PHOENIX)) ||
          value.count >= 5) {
        if (last_shape !== SF.SHAPE_FLUSHBOMB &&
            (last_shape !== SF.SHAPE_4BOMB || value.value > last_value)) {
          let candidate = CardLogic.RemoveCards(value.cards, [SF.PHOENIX]);
          CardLogic.WishFilter(candidate, wish).forEach(results.add, results);
        }
      }
    }
    // Check flush bombs.
    // Sort lowest numerical first.
    cards = cards.sort(function(left, right) {
      return left - right;
    });
    // Take advantage of the fact that suits are consecutive
    // in the card numbers.
    let best_length = 1;
    for (let i = 1; i < cards.length; i++) {
      // Check if they are consecutive numbers and same suits.
      if (cards[i] - 1 === cards[i - 1] &&
          cardSuit(cards[i]) === cardSuit(cards[i - 1])) {
        best_length++;
      } else {
        best_length = 1;
      }
      if ((last_shape === SF.SHAPE_FLUSHBOMB && best_length >= last_length &&
           cardNum(cards[i]) > last_value) ||
          (last_shape !== SF.SHAPE_FLUSHBOMB && best_length >= 5)) {
        let candidate = [];
        for (let x = 0; x < best_length; x++) {
          candidate.push(cards[i - x])
        }
        CardLogic.WishFilter(candidate, wish).forEach(results.add, results);
      }
    }
    //log('startprint')
    //for (var it = results.values(), val = null; val = it.next().value;) {
    //  log('RETURNING', val)
			//}

    return results;
		*/
  }
	
	// Put the phoenix at the end of the cards array.
	static MovePhoenixLast(values) {
		for (let value of values) {
			for (let i = 0; i < value.cards.length-1; i++) {
				if (value.cards[i] >= SF.PHOENIX_RANGE) {
					[value.cards[i], value.cards[value.cards.length-1]] = [value.cards[value.cards.length-1], value.cards[i]];
				}
			}
		}
	}
	
  static PlayWishFilter(plays, wish) {
    if (wish === null) {
      return plays;
    }
		let results = [];
    const wish_num = cardNum(wish);
		for (let play of plays) {
	    let satisfies_wish = false;
	    for (let card of play) {
	      // No phoenix to satisfy the wish.
	      if (cardNum(card) === wish_num && card < SF.DOG) {
	        satisfies_wish = true;
	        break;
	      }
	    }
	    if (satisfies_wish) {
	      results.push(play);
	    }
		}
    return results;
  }
	
	static UniqueString(play) {
		let text = '';
		for (let card of play) {
			text += card+",";
		}
		return text;
	}
	
	static DeduplicatePlays(plays) {
		let results = [];
    let known = {};		
		for (let play of plays) {
			let unique_string = CardLogic.UniqueString(play);
			if (!known[unique_string]) {
				results.push(play);
				known[unique_string] = true;
			}
		}
		return results;
	}
	
  // Returns all the combinations of legal plays, with last shape
	// and wish handling when appropriate.
	// If playable_cards is true, don't return the shapes but rather the cards available.
	static LegalPlays(cards, last_play, wish /*wish_card_value*/, /*optional*/playable_cards) {
	  let last_shape = null;
	  let last_value = null;
	  let last_length = null;
		if (last_play) {
		  last_shape = last_play.shape;
		  last_value = last_play.value;
		  last_length = last_play.length;
		}
		let results = [];

	  if (CardLogic.ContainsCard(cards, SF.PHOENIX, /*skip_phoenix_cast*/ true)) {
	    // Phoenix can be any non-bomb value.
	    // The easiest way to deal with the phoenix is probably to test each
	    // of its potential values. Need to represent it in a unique suit.
	    for (let i = 0; i < SF.SUIT_SIZE; i++) {
	      let test_cards = CardLogic.CastPhoenix(cards, i);
				results = results.concat(CardLogic.LegalPlays(test_cards, last_play, wish, playable_cards));
	    }
			for (let result of results) {
				if (result.length === 1 && result[0] >= SF.PHOENIX_RANGE) {
					// Standalone phoenix doesn't have a shape value.
					result[0] = SF.PHOENIX;
				}
			}
			results = CardLogic.DeduplicatePlays(results);
			let wish_filter_results = CardLogic.PlayWishFilter(results, wish);
			if (!wish_filter_results || wish_filter_results.length === 0) {
				// Can't satisfy the wish, allow everything.
				wish_filter_results = results;
			}
	    return wish_filter_results;
	  }

	  //
	  // Analysis.
	  // There is a shape if we got here. Need to match the shape.
	  //
	  let values = CardLogic.GetValues(cards);
		CardLogic.MovePhoenixLast(values);
	  if (last_shape) {
			switch (last_shape) {
		    case SF.SHAPE_SINGLE: {
		      for (let card of cards) {
		        if ((card >= SF.PHOENIX_RANGE && last_play.cards[0] !== SF.DRAGON) ||
		            (card < SF.PHOENIX_RANGE && cardNum(card) > last_value)) {
							results.push([card]);
		        }
		      }
		      break;
		    }
		    case SF.SHAPE_PAIR: {
		      for (let value of values) {
		        if (value.value > last_value && value.count >= 2) {
							if (playable_cards) {
								results.push(value.cards);
							} else {
								results.push([value.cards[0], value.cards[1]]);
							}
		        }
		      }
		      break;
		    }
		    case SF.SHAPE_TRIPS: {
		      for (let value of values) {
		        if (value.value > last_value && value.count >= 3) {
							if (playable_cards) {
								results.push(value.cards);
							} else {
								results.push([value.cards[0], value.cards[1], value.cards[2]]);
							}
		        }
		      }
		      break;
		    }
		    // No case for 4-of-a-kind. See bombs below.
		    case SF.SHAPE_HOUSE: {
		      let trips = [];
		      let pairs = [];
		      for (let value of values) {
		        if (value.value > last_value && value.count >= 3) {
		          trips.push(value);
		        }
		      }
		      for (let value of values) {
		        if (value.count >= 2) {
		          pairs.push(value);
		        }
		      }
		      for (let trip of trips) {
		        for (let pair of pairs) {
		          if (trip.value != pair.value) {
								if (playable_cards) {
									results.push(trip.cards);
									results.push(pair.cards);
								} else {								
									results.push([trip.cards[0],trip.cards[1],trip.cards[2],pair.cards[0],pair.cards[1]]);
								}
		          }
		        }
		      }
		      break;
		    }
		    case SF.SHAPE_CONSEC: {
		      // Need to match the length.
		      let len = 0;
		      for (let i = 1; i < values.length; i++) {
		        let value = values[i];
		        let prior_value = values[i - 1];
		        if (value.count >= 2 && prior_value.count >= 2 &&
		            value.value - 1 == prior_value.value) {
		          if (len === 0) {
		            len = 2;
		          } else {
		            len++;
		          }
		        } else {
		          len = 0;
		        }
		        if (len >= last_length && value.value > last_value) {
		          // Found a consecutive match.
		          let candidate = [];
		          for (let z = 0; z < last_length; z++) {
								if (playable_cards) {
									candidate = candidate.concat(values[i-z].cards)
								} else {
									candidate.push(values[i-z].cards[0]);
									candidate.push(values[i-z].cards[1]);
								}
		          }
							results.push(candidate);
		        }
		      }
		      break;
		    }
		    case SF.SHAPE_STRAIGHT: {
		      // Similar to above.
		      let len = 1;
		      for (let i = 1; i < values.length; i++) {
		        if (values[i].value - 1 == values[i - 1].value) {
		          len++;
		        } else {
		          len = 1;
		        }
		        if (len >= last_length && values[i].value > last_value) {
		          // Found a consecutive match.
		          let candidate = [];
		          for (let z = 0; z < last_length; z++) {
								if (playable_cards) {
									candidate = candidate.concat(values[i-z].cards)
								} else {
									candidate.push(values[i-z].cards[0]);
								}
		          }
							results.push(candidate);
		        }
		      }
		      break;
		    }
		    default:
		      // Handle bombs below.
			}
	  } else {
	  	// No last_shape. Add all available shapes.
      for (let value of values) {
				// Single.
				//if (value.cards[0] < SF.PHOENIX_RANGE) {
					results.push([value.cards[0]]);
					//}
				// Pairs.
        if (value.count >= 2) {
					if (playable_cards) {
						results.push(value.cards);
					} else {
						results.push([value.cards[0], value.cards[1]]);
					}
				}
				// Don't break up 4-bombs here, to reduce the combinations.
				// Trips.
        if (value.count >= 3) {
					if (playable_cards) {
						results.push(value.cards);
					} else {
						results.push([value.cards[0], value.cards[1], value.cards[2]]);
					}
				}
			}
			// No case for 4-of-a-kind. See bombs below.
			// Full house.
      let trips = [];
      let pairs = [];
      for (let value of values) {
        if (value.count == 3) {
          trips.push(value);
        }
      }
      for (let value of values) {
        if (value.count >= 2) {
          pairs.push(value);
        }
      }
      for (let trip of trips) {
        for (let pair of pairs) {
          if (trip.value != pair.value) {
						if (playable_cards) {
							results.push(trip.cards);
							results.push(pair.cards);
						} else {								
							results.push([trip.cards[0],trip.cards[1],trip.cards[2],pair.cards[0],pair.cards[1]]);
						}
          }
        }
      }			
			// Consecutive.
      let len = 0;
      for (let i = 1; i < values.length; i++) {
        let value = values[i];
        let prior_value = values[i - 1];
        if (value.count >= 2 && prior_value.count >= 2 &&
            value.value - 1 == prior_value.value) {
          if (len === 0) {
            len = 2;
          } else {
            len++;
          }
        } else {
          len = 0;
        }
        // Found a consecutive match.
				for (let clipped_length = 2; clipped_length <= len; clipped_length++) {
          let candidate = [];
					for (let z = 0; z < clipped_length; z++) {
						if (playable_cards) {
							candidate = candidate.concat(values[i-z].cards)
						} else {
							candidate.push(values[i-z].cards[0]);
							candidate.push(values[i-z].cards[1]);
						}
					}
					results.push(candidate);
				}
      }				
      // Straight. Similar to above.
      len = 1;
      for (let i = 1; i < values.length; i++) {
        if (values[i].value - 1 == values[i - 1].value) {
          len++;
        } else {
          len = 1;
        }
        if (len >= 5) {
          // Found a consecutive match.
					for (let clipped_length = 5; clipped_length <= len; clipped_length++) {
	          let candidate = [];
						for (let z = 0; z < clipped_length; z++) {
							if (playable_cards) {
								candidate = candidate.concat(values[i-z].cards)
							} else {							
								candidate.push(values[i-z].cards[0]);
							}
						}
						results.push(candidate);
					}
        }
      }
	  }
	  // Bombs are a little tricky.
	  // 4-bombs are allowed. Unless they have phoenix.
	  //    And unless a higher bomb has been played.
	  // 5-bombs are allowed (don't need to check phoenix since it's a different
	  // suit)
	  //    Unless a higher bomb has been played.
	  // Detection logic is similar to ContainsBomb().

	  // Check 4-bombs.
		if (last_shape) {
		  for (let value of values) {
		    if ((value.count == 4 &&
		         !CardLogic.ContainsCard(value.cards, SF.PHOENIX)) ||
		        value.count >= 5) {
		      if (last_shape !== SF.SHAPE_FLUSHBOMB &&
		          (last_shape !== SF.SHAPE_4BOMB || value.value > last_value)) {
						results.push([value.cards[0], value.cards[1], value.cards[2], value.cards[3]]);
		      }
		    }
		  }
		} else {  // No last_shape.
		  for (let value of values) {
		    if ((value.count == 4 &&
		         !CardLogic.ContainsCard(value.cards, SF.PHOENIX)) ||
		        value.count >= 5) {
					results.push([value.cards[0], value.cards[1], value.cards[2], value.cards[3]]);
				}
			}
		}
	  // Check flush bombs.
	  // Sort lowest numerical first.
	  cards = cards.sort(function(left, right) {
	    return left - right;
	  });
	  // Take advantage of the fact that suits are consecutive
	  // in the card numbers.
		if (last_shape) {
		  let best_length = 1;
		  for (let i = 1; i < cards.length; i++) {
		    // Check if they are consecutive numbers and same suits.
		    if (cards[i] - 1 === cards[i - 1] &&
		        cardSuit(cards[i]) === cardSuit(cards[i - 1])) {
		      best_length++;
		    } else {
		      best_length = 1;
		    }
        
        // Check sub-permutations for valid flush bombs when following a play
        for (let sub_len = 5; sub_len <= best_length; sub_len++) {
          let top_card_of_sub = cards[i]; // End of the straight flush
          if ((last_shape === SF.SHAPE_FLUSHBOMB && sub_len >= last_length &&
               cardNum(top_card_of_sub) > last_value) ||
              (last_shape !== SF.SHAPE_FLUSHBOMB && sub_len >= 5)) {
            let candidate = [];
            for (let x = 0; x < sub_len; x++) {
              candidate.push(cards[i - x]);
            }
            results.push(candidate);
          }
        }
		  }
		} else {  // No last_shape.
		  let best_length = 1;
		  for (let i = 1; i < cards.length; i++) {
		    // Check if they are consecutive numbers and same suits.
		    if (cards[i] - 1 === cards[i - 1] &&
		        cardSuit(cards[i]) === cardSuit(cards[i - 1])) {
		      best_length++;
		    } else {
		      best_length = 1;
		    }
		    if (best_length >= 5) {
					for (let clipped_length = 5; clipped_length <= best_length; clipped_length++) {
            // Also generate sub-permutations dropped from the top
	          let candidate = [];
						for (let z = 0; z < clipped_length; z++) {
							candidate.push(cards[i-z]);
						}
						results.push(candidate);
					}
		    }
		  }			
		}
		let wish_filter_results = CardLogic.PlayWishFilter(results, wish);
		if (!wish_filter_results || wish_filter_results.length === 0) {
			// Can't satisfy the wish, allow everything.
			wish_filter_results = results;
		}
	  return wish_filter_results;
	}
	
	static PrintCards(cards,optional_wish) {
		if (cards.length === 0) {
			return "[Empty]";
		}
		let text = '';
		for (let i = 0; i < cards.length; i++) {
			text += cardStr(cards[i]);
			if (i < cards.length-1) {
				text += ",";
			}
		}
		text += " ("
		for (let i = 0; i < cards.length; i++) {
			text += cards[i];
			if (i < cards.length-1) {
				text += ",";
			}
		}
		text += ")";
		if (optional_wish) text += " w: "+(optional_wish+2);
		return text;
	}
	


  // Reminder these are all static.
};
})();
