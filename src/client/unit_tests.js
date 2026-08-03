var test_results = [];

function assertEqual(testName, expected, actual) {
    let expectedStr = JSON.stringify(expected, Object.keys(expected || {}).sort());
    let actualStr = JSON.stringify(actual, Object.keys(actual || {}).sort());
    if (expectedStr === actualStr) {
        let msg = "PASS: " + testName;
        // console.log(msg); // Optional: can be noisy
        test_results.push(msg);
    } else {
        let msg = "FAIL: " + testName + " | Expected: " + expectedStr + " | Actual: " + actualStr;
        console.error(msg);
        test_results.push(msg);
    }
}

function runTests() {
    try {
        // CardLogic is global

        // Test 1: GetShape - Single A
        let shapeSingleA = CardLogic.GetShape([12]); // Ace of suit 0
        assertEqual("GetShape Single A", {shape: SF.SHAPE_SINGLE, value: 14}, shapeSingleA);

        // Test 2: GetShape - Dragon
        let shapeDragon = CardLogic.GetShape([SF.DRAGON]);
        assertEqual("GetShape Single Dragon", {shape: SF.SHAPE_SINGLE, value: 99}, shapeDragon);

        // Test 3: GetShape - Pair
        let shapePair = CardLogic.GetShape([12, 25]); // Aces
        assertEqual("GetShape Pair Aces", {shape: SF.SHAPE_PAIR, value: 14}, shapePair);

        // Test 4: GetShape - Trips
        let shapeTrips = CardLogic.GetShape([12, 25, 38]); // Aces
        assertEqual("GetShape Trips Aces", {shape: SF.SHAPE_TRIPS, value: 14}, shapeTrips);

        // Test 5: GetShape - Full House
        let shapeHouse = CardLogic.GetShape([12, 25, 38, 0, 13]); // Aces over 2s
        assertEqual("GetShape Full House Aces over 2s", {shape: SF.SHAPE_HOUSE, value: 14}, shapeHouse);

        // Test 6: CheckShapesAndFit - Valid single play
        let fitValidSingle = CardLogic.CheckShapesAndFit([12], shapeSingleA, {shape: SF.SHAPE_SINGLE, value: 13}); // A over K
        assertEqual("CheckShapesAndFit Valid Single A over K", undefined, fitValidSingle);

        // Test 7: CheckShapesAndFit - Invalid single play
        let fitInvalidSingle = CardLogic.CheckShapesAndFit([11], {shape: SF.SHAPE_SINGLE, value: 13}, {shape: SF.SHAPE_SINGLE, value: 14}); // K over A
        assertEqual("CheckShapesAndFit Invalid Single K over A", "Weak play", fitInvalidSingle);

        // Test 8: CanFulfillWish
        // A player holds 3 (card 1) and Phoenix (card 54)
        // Wish is 3
        let wishCard = 1;
        let pcardSet = CardLogic.LegalPlayCards([1, SF.PHOENIX], null, wishCard);
        
        let hasCard1 = false;
        pcardSet.forEach(c => {
            if (c === 1) hasCard1 = true;
        });
        assertEqual("LegalPlayCards includes wished card with Phoenix", true, hasCard1);

        // Test 9: Bomb shapes
        let shapeBomb = CardLogic.GetShape([0, 13, 26, 39]); // Four 2s
        assertEqual("GetShape 4-Bomb 2s", {shape: SF.SHAPE_4BOMB, value: 2}, shapeBomb);

        // Test 10: GetShape - Straight
        let shapeStraight = CardLogic.GetShape([0, 14, 2, 16, 4]); // 2, 3, 4, 5, 6 (mixed suits)
        assertEqual("GetShape Straight 6-high", {shape: SF.SHAPE_STRAIGHT, length: 5, value: 6}, shapeStraight);

        // Test 11: GetShape - Consecutive Pairs
        let shapeConsec = CardLogic.GetShape([0, 13, 1, 14, 2, 15]); // 22, 33, 44 
        assertEqual("GetShape Consecutive Pairs 4-high", {shape: SF.SHAPE_CONSEC, length: 3, value: 4}, shapeConsec);

        // Test 12: CheckShapesAndFit - Bomb over Single
        let fitBombOverSingle = CardLogic.CheckShapesAndFit([0, 13, 26, 39], shapeBomb, shapeSingleA);
        assertEqual("CheckShapesAndFit Bomb over Single A", undefined, fitBombOverSingle);

        // Test 13: CheckShapesAndFit - Straight Flush over 4-Bomb
        let shapeFlushBomb = CardLogic.GetShape([0, 1, 2, 3, 4]); // 2,3,4,5,6 of suit 0
        let fitFlushBombOver4Bomb = CardLogic.CheckShapesAndFit([0, 1, 2, 3, 4], shapeFlushBomb, shapeBomb);
        assertEqual("CheckShapesAndFit Straight Flush Bomb over 4-Bomb", undefined, fitFlushBombOver4Bomb);

        // Test 14: CheckShapesAndFit - 4-Bomb over Straight Flush
        let fit4BombOverFlushBomb = CardLogic.CheckShapesAndFit([0, 13, 26, 39], shapeBomb, shapeFlushBomb);
        assertEqual("CheckShapesAndFit 4-Bomb over Straight Flush", "Smaller bomb", fit4BombOverFlushBomb);

        // Test 15: Phoenix vs Dragon (official rules: Phoenix cannot beat Dragon)
        let shapePhoenix = CardLogic.GetShape([SF.PHOENIX], shapeDragon);
        let fitPhoenixOverDragon = CardLogic.CheckShapesAndFit([SF.PHOENIX], shapePhoenix, shapeDragon);
        assertEqual("CheckShapesAndFit Phoenix over Dragon", "Weak play", fitPhoenixOverDragon);

        // Test 16: Phoenix as wild in Pair
        let shapePhoenixPair = CardLogic.GetShape(CardLogic.CastPhoenix([0, SF.PHOENIX], 0)); // Two 2s
        assertEqual("GetShape Phoenix as wild in Pair", {shape: SF.SHAPE_PAIR, value: 2}, shapePhoenixPair);

        // Test 17: Dog lead
        let shapeDog = CardLogic.GetShape([SF.DOG]);
        assertEqual("GetShape Dog", {shape: SF.SHAPE_DOG}, shapeDog);
        let fitDogAnywhere = CardLogic.CheckShapesAndFit([SF.DOG], shapeDog, shapeSingleA);
        assertEqual("CheckShapesAndFit Dog over Single (invalid)", "Wrong shape", fitDogAnywhere);

        // Test 18: Full House Triple priority
        let shapeHouse3sOverAs = CardLogic.GetShape([1, 14, 27, 25, 38]); // 3s over Aces
        assertEqual("GetShape Full House 3s over Aces", {shape: SF.SHAPE_HOUSE, value: 3}, shapeHouse3sOverAs);

        // Test 19: Consecutive Pairs Check
        let shapeConsecPairs = CardLogic.GetShape([0, 13, 1, 14]); // 22, 33
        assertEqual("GetShape Consecutive Pairs (2-pair)", {shape: SF.SHAPE_CONSEC, length: 2, value: 3}, shapeConsecPairs);

        // Test 20: LegalPlays with Wish
        // Player holds 3 (1), 4 (2), 5 (3), 6 (4), 7 (5). Wish is 3.
        let wish3 = 1; // Card 1 is a 3.
        let legalPlaysWish = CardLogic.LegalPlays([1, 2, 3, 4, 15], null, wish3);
        let allSatisfyWish = legalPlaysWish.every(play => play.some(c => cardNum(c) === 3));
        assertEqual("LegalPlays all satisfy wish if possible", true, allSatisfyWish);

        // Test 21: Bomb vs Bomb (Value)
        let shapeBomb2s = CardLogic.GetShape([0, 13, 26, 39]);
        let shapeBomb3s = CardLogic.GetShape([1, 14, 27, 40]);
        let fit3BombOver2Bomb = CardLogic.CheckShapesAndFit([1, 14, 27, 40], shapeBomb3s, shapeBomb2s);
        assertEqual("CheckShapesAndFit 3-Bomb over 2-Bomb", undefined, fit3BombOver2Bomb);

        // Test 22: Flush Bomb length priority
        let shapeFlushBomb5 = CardLogic.GetShape([0, 1, 2, 3, 4]); // 5 length
        let shapeFlushBomb6 = CardLogic.GetShape([5, 6, 7, 8, 9, 10]); // 6 length but suit 0 as well
        let fitLongerFlushBomb = CardLogic.CheckShapesAndFit([5, 6, 7, 8, 9, 10], shapeFlushBomb6, shapeFlushBomb5);
        assertEqual("CheckShapesAndFit Longer Flush Bomb over shorter", undefined, fitLongerFlushBomb);

        // Test 23: Straight with Mah Jong
        let shapeStraightMahJong = CardLogic.GetShape([SF.ONE, 0, 14, 2, 16]); // 1, 2, 3, 4, 5
        assertEqual("GetShape Straight with Mah Jong", {shape: SF.SHAPE_STRAIGHT, length: 5, value: 5}, shapeStraightMahJong);

        // Test 24: Phoenix in Straight Flush (Should downgrade to regular Straight)
        let phoenix0Cards = CardLogic.CastPhoenix([SF.PHOENIX], 0); // phoenix cast to 2 of suit 0
        let flushCardsWithPhoenix = [1, 2, 3, 4].concat(phoenix0Cards); // 3,4,5,6 suit 0, plus casted 2
        let shapeFlushBombPhoenix = CardLogic.GetShape(flushCardsWithPhoenix);
        assertEqual("GetShape Straight with Phoenix (NOT FLUSHBOMB)", {shape: SF.SHAPE_STRAIGHT, length: 5, value: 6}, shapeFlushBombPhoenix);

        // Test 25: Dragon beats A
        let fitDragonOverA = CardLogic.CheckShapesAndFit([SF.DRAGON], shapeDragon, shapeSingleA);
        assertEqual("CheckShapesAndFit Dragon over A", undefined, fitDragonOverA);

        // Test 26: Dragon beats Phoenix
        let shapePhoenixA = CardLogic.GetShape([SF.PHOENIX], shapeSingleA);
        let fitDragonOverPhoenix = CardLogic.CheckShapesAndFit([SF.DRAGON], shapeDragon, shapePhoenixA);
        assertEqual("CheckShapesAndFit Dragon over Phoenix", undefined, fitDragonOverPhoenix);

        // Test 27: Dog played anywhere is invalid
        let fitDogAnywhere2 = CardLogic.CheckShapesAndFit([SF.DOG], shapeDog, shapeBomb);
        assertEqual("CheckShapesAndFit Dog over Bomb (invalid)", "Wrong shape", fitDogAnywhere2);
        
        // Test 28: Phoenix over Dragon behavior verification
        let shapePhoenixOverDragon = CardLogic.GetShape([SF.PHOENIX], shapeDragon);
        assertEqual("GetShape Phoenix over Dragon (value cap)", {shape: SF.SHAPE_SINGLE, value: 1.5}, shapePhoenixOverDragon);

        // --- NEW REGRESSION TESTS ---

        // Test 29: ValidPhoenixValues Singleton Logic
        // Playing Phoenix over a single K (value 13). Expect valid values to reflect anything since it's a wild,
        // but mostly it's used internally. The core issue was singleton Phoenix over a high card.
        let validPhoenixSingletonOverK = CardLogic.ValidPhoenixValues([SF.PHOENIX], shapeSingleA /* A over K shape from earlier was repurposed, let's just make a new shape */ );
        let shapeSingleK = CardLogic.GetShape([11]); // King
        let validPhoenixOversingleK = CardLogic.ValidPhoenixValues([SF.PHOENIX], shapeSingleK);
        // We expect it to be valid as long as it returns *some* valid forms (it acts as K.5).
        assertEqual("ValidPhoenixValues for Singleton Phoenix over K", 13, validPhoenixOversingleK.length);

        // Test 30: Flush Bomb sub-permutations (e.g., 5 cards out of 6)
        // If holding 2,3,4,5,6,7. Legal plays should include 2-6 and 3-7.
        let flushBomb6 = [0, 1, 2, 3, 4, 5]; // 2..7 of suit 0
        let generatedBombPlays = CardLogic.LegalPlays(flushBomb6, null, null, true);
        let has2to6 = false;
        let has3to7 = false;
        let has2to7 = false;
        generatedBombPlays.forEach(play => {
            if (play.length === 5) {
                if (play.includes(0) && play.includes(4)) has2to6 = true;
                if (play.includes(1) && play.includes(5)) has3to7 = true;
            } else if (play.length === 6) {
                has2to7 = true;
            }
        });
        assertEqual("LegalPlays generates all Flush Bomb partial sub-sequences", true, has2to6 && has3to7 && has2to7);

        // Test 31: Wish fulfillment enforces Bombs
        // Imagine led card is Single 4 (value 4).
        // Hand contains 5 (value 5) and 4-Bomb of 3s (value 3).
        // Wish is 3. We CAN satisfy the wish by playing the bomb of 3s.
        // The rule requires that if a player CAN fulfill a wish, they MUST, even if it means breaking/playing a bomb.
        let handWithBombAndWish = [3, 16, 29, 42, 4]; // 3s bomb (3, 16, 29, 42) and a 5 (4)
        let wishIs3 = 3;
        let shapeSingle4 = CardLogic.GetShape([2]); // Single 4
        
        let legalPlaysOverSingle = CardLogic.LegalPlays(handWithBombAndWish, shapeSingle4, wishIs3, true);
        
        // legalPlaysOverSingle should ONLY include the 4-bomb of 3s, because it MUST be played to satisfy the wish.
        // It should NOT include the 5 (card 4).
        let canPlay5 = legalPlaysOverSingle.some(play => play.length === 1 && play[0] === 4);
        let canPlayBomb = legalPlaysOverSingle.some(play => play.length === 4 && play.includes(3) && play.includes(16));
        
        assertEqual("LegalPlays forces a bomb to be played to fulfill a wish", true, !canPlay5 && canPlayBomb);

    } catch(e) {
        test_results.push("ERROR: " + e.message + " | Stack: " + e.stack);
    }
    if (typeof document !== 'undefined' && document.getElementById) {
        let el = document.getElementById("results");
        if (el) el.innerHTML = test_results.join("<br>");
    }

}

document.addEventListener("DOMContentLoaded", function() {
  runTests();
});
