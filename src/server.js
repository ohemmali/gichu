'use strict';

const express = require('express');
const app = express();

const server = require('http').Server(app);
const io = require('socket.io')(server, {
  pingTimeout: 60000,
  pingInterval: 10000,
});
const path = require('path');

const kNumUndoStates = 10;
const server_start_time = new Date().toLocaleDateString("en-US",{ weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

// **NOTE** these are also defined in gameengine.js.
const GAME_STAGE_GATHER = 1;
const GAME_STAGE_TRADE = 2;
const GAME_STAGE_PLAY = 3;
const GAME_STAGE_END_HAND = 4;
const GAME_STAGE_END_GAME = 5;

// Serve up all files in the root folder.
app.get('/', (req, res) => {
	if (req.url.includes("table=")) {
		res.sendFile(path.join(__dirname, '/client/index.html'));
	} else {
		res.send(GetLobbyHtml())
	}
});
app.use(express.static('./client'))

// Singleton globals.
let room_states = {};  // Room to room data mapping.
let room_prior_states = {};
let room_seconds = {};  // Room to last update seconds. Used to clear old states.

const GetSeconds = function() {
	return Math.round((new Date()).getTime() / 1000);
}

const GetState = function(room) {
	if (room_seconds[room] && room_seconds[room] < GetSeconds() - 3600) {
		// Hasn't been updated in an hour. Reset the room.
		console.log('Resetting room due to timeout: '+room);
		delete room_states[room];
		delete room_prior_states[room];
		delete room_seconds[room];
	}
	return room_states[room];  // Can be undefined.
}

const PopState = function(room) {
	if (!room_prior_states[room] || room_prior_states[room].length === 0) {
		return;
	}
	room_states[room] = room_prior_states[room].pop();
}

// Update the state if the game state advanced. First received tiebreaks on same IDs.
const SetState = function(room, new_state) {
	let existing_state = room_states[room];
	// Set the state if it's an update. Note the client
	// will handle identification of rejected states, it
	// doesn't need to be done here.
	if (!existing_state || existing_state.state_ordinal < new_state.state_ordinal) {
		if (existing_state) {
			// Store the prior state for undo.
			if (!room_prior_states[room]) {
				room_prior_states[room] = [];
			}
			if (room_prior_states[room].length >= kNumUndoStates) {
				room_prior_states[room].shift();
			}
			room_prior_states[room].push(room_states[room]);
			// Update stats if needed.
			if (existing_state && existing_state.game_stage === GAME_STAGE_PLAY && new_state.game_stage === GAME_STAGE_END_HAND) {
				UpdateEndHandStats(existing_state);
			}
			if (existing_state && existing_state.game_stage === GAME_STAGE_PLAY && new_state.game_stage === GAME_STAGE_END_GAME) {
				UpdateEndGameStats(existing_state, new_state);
			}
		}
		
	  room_states[room] = new_state;		
		room_seconds[room] = GetSeconds();
	}
}


// Room-based messaging with simple state.
io.on('connection', (socket) => {
	console.log("Connection - "+socket.handshake.address);
  socket.on('join', (room) => {
    for (const room_key in socket.rooms) {
      // This also clears the default room.
      socket.leave(room_key);
    }
    socket.join(room);
    console.log('Player connected to room '+room+" - "+(new Date()).toLocaleString()+" - "+socket.handshake.address);
    io.to(room).emit('receivestate', GetState(room));
  });
  socket.on('sendstate', (msg, player_name) => {
		socket.name = player_name;
    for (const room in socket.rooms) {  // Should be just one.
			socket.myroom = room;  // Store for 'disconnect'.
			SetState(room, msg);
      //io.to(room).emit('receivestate', msg);
	    io.to(room).emit('receivestate', GetState(room));
    }
  });
  socket.on('undo_state', () => {
    for (const room in socket.rooms) {
			PopState(room);
			let state = GetState(room);
			state.undoing = true;
	    io.to(room).emit('receivestate', state);
    }
	});
  socket.on('disconnect', function () {
		io.to(socket.myroom).emit('player_leave_event', socket.name);
		console.log(socket.name+" disconnected from "+socket.myroom+" on "+(new Date()).toLocaleString()+" - "+socket.handshake.address);
  });
  socket.on('forcedisconnect', function (target_name) {
		io.to(socket.myroom).emit('player_leave_event', target_name);
		console.log(target_name+" forcibly disconnected from "+socket.myroom+" on "+(new Date()).toLocaleString()+" - "+socket.handshake.address);
  });
});

// Startup.
if (module === require.main) {
  const PORT = process.env.PORT || 9999;
  server.listen(PORT, () => {
    console.log(`Gichu server listening on port ${PORT}`);
    console.log('Press Ctrl+C to quit.');
  });
}

// ========= STATS ==========
const GetLobbyHtml = function() {
	let html = "<html><head><title>Gichu Lobby</title><style>table, th, td {  border: 1px solid black;  border-collapse: collapse; padding: 5px; }</style></head><body>";
	html += "<h1>Gichu Lobby</h1>";
	html += "<h3>Active Tables</h3><table><tr><td><b>Table</b></td><td><b>Players</b></td><td><b>Status</b></td><td><b>Last Update</b></td></tr>";
	
	const current_seconds = GetSeconds();
	const recent_seconds = 60*60;  // Seconds to minutes.
	for (let room in room_states) {
		if (room_seconds[room] + recent_seconds > current_seconds) {
			let stage = room_states[room].game_stage;
			let progress_text = stage===GAME_STAGE_TRADE || stage === GAME_STAGE_PLAY || stage === GAME_STAGE_END_HAND ? "In Progress" : "Not Started";
			let last_updated = Math.round((current_seconds-room_seconds[room])/60);
			if (last_updated > 0) {
				last_updated = last_updated + " min";
			} else {
				last_updated = "Now"
			}
			html += "<tr><td><a href=\"/?table="+room+"\">"+room+"</a></td><td>"+Object.keys(room_states[room].player_tables).join(", ")+"</td><td>"+progress_text+"</td><td>"+last_updated+"</td></tr>";
		}
	}
	html += "</table>";

	html += "<h3>Game Stats</h3>";
	html += "Stats Started: "+server_start_time+"<br>";
	html += "Total Games Played: "+total_games_played+"<br>";
	if (total_games_played > 0) {
		html += "Total Hands Played: "+total_hands_played+" ("+(Math.round(total_hands_played/total_games_played*10)/10)+" per game)<br>";
	}
	html += "Points Hands: "+points_hands+"<br>";
	let most_games = 0;
	let most_player = "";
	for (let obj in player_games) {
		if (player_games[obj] > most_games) {
			most_games = player_games[obj];
			most_player = obj;
		} else if (player_games[obj] === most_games) {
			most_player += ", "+obj;
		}
	}
	if (most_games > 0) {
		html += "Most Games Played: "+most_player+" ("+most_games+" games)<br>";
	}
	let most_wins = 0;
	let most_win_player = "";
	for (let obj in player_wins) {
		if (player_wins[obj] > most_wins) {
			most_wins = player_wins[obj];
			most_win_player = obj;
		} else if (player_wins[obj] === most_wins) {
			most_win_player += ", "+obj;
		}
	}
	if (most_wins > 0) {
		html += "Most Games Won: "+most_win_player+" ("+most_wins+" games)<br>";
	}
	let win_rate = 0;
	let win_rate_player = "";
	for (let obj in player_wins) {
		if (player_wins[obj]/player_games[obj] > win_rate) {
			win_rate = player_wins[obj]/player_games[obj];
			win_rate_player = obj;
		} else if (player_wins[obj]/player_games[obj] === win_rate) {
			win_rate_player += ", "+obj;
		}
	}
	if (win_rate_player !== "") {
		html += "Best Win Rate: "+win_rate_player+" ("+Math.round(win_rate*100)+"%)<br>";
	}
	if (highest_score > 0) {
		html += "Highest game score: "+highest_score+" ("+highest_score_players+")<br>";
	}
	html += "Tichu Calls: "+tichu_calls+"<br>";
	if (tichu_calls > 0) {
		html += "Tichu Calls Made: "+tichu_made+" ("+Math.round(tichu_made/tichu_calls*100)+"%)<br>";
	}
	html += "Grand Calls: "+grand_calls+"<br>";
	if (grand_calls > 0) {
		html += "Grand Calls Made: "+grand_made+" ("+Math.round(grand_made/grand_calls*100)+"%)<br>";
	}
	html += "4-Bombs Played: "+bombs_played_4+"<br>";
	html += "Flush Bombs Played: "+bombs_played_flush+"<br>";
	
	html += "</body>";
	return html;
}

let total_games_played = 0;
let total_hands_played = 0;
let points_hands = 0;
let player_games = {};
let player_wins = {};
let total_player_score = {};
let tichu_calls = 0;
let grand_calls = 0;
let tichu_made = 0;
let grand_made = 0;
let bombs_played_4 = 0;
let bombs_played_flush = 0;
let highest_score = 0;
let highest_score_players = "";
// Most common wish?

const UpdateEndHandStats = function(state) {
	total_hands_played++;
	let points_hand = true;
	for (let i = 0; i < 4; i++) {
		if (state.grand_tichu[i]) {
			grand_calls++;
			if (state.first_out === i) {
				grand_made++;
			}
			points_hand = false;
		}
		if (state.tichu[i]) {
			tichu_calls++;
			if (state.first_out === i) {
				tichu_made++;
			}
			points_hand = false;
		}
	}
	if (points_hand) {
		points_hands++;
	}
	for (let tricks of state.trick_history) {
		for (let trick of tricks) {
			if (trick.shape === 106) {
				bombs_played_4++;
			} else if (trick.shape === 107) {
				bombs_played_flush++;
			}
		}
	}
}

const UpdateEndGameStats = function(prior_state, new_state) {
	UpdateEndHandStats(prior_state);
	
	total_games_played++;
	let scores = [new_state.score[0] + new_state.score[2], new_state.score[1] + new_state.score[3]];
	let first_table_won = scores[0] > scores[1];
	for (let i = 0; i < 4; i++) {
		let name = prior_state.table_players[i];
		if (!player_games[name]) {
			player_games[name] = 0;
		}
		player_games[name]++;
		if (!total_player_score[name]) {
			total_player_score[name] = 0;
		}
		total_player_score[name]++;
		if (first_table_won === (i%2 === 0)) {
			if (!player_wins[name]) {
				player_wins[name] = 0;
			}
			player_wins[name]++;
		}
	}
	for (let i = 0; i < 2; i++) {
		if (scores[i] > highest_score) {
			highest_score = scores[i];
			highest_score_players = prior_state.table_players[i]+", "+prior_state.table_players[i+2];
		}
	}
}

