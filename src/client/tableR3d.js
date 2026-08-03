/*
passes
light

*/

/*
 * 3D portions of game renderering.
 *
 */
(function() {

	const near_plane = 0.1;
	const perspective_camera_angle = 75;
	const table_size = 5;
	const table_height = 0.2;
	const table_legs_height = 2;
	const card_scale = 1;
	const cube_light_size = 0.3;
	const UP_VECTOR = new THREE.Vector3(0, 0, 1);
	const ZERO_VECTOR = new THREE.Vector3(0, 0, 0);
	const NO_ROTATION = new THREE.Quaternion();
	const play_shape_scale = 4.8;

Gichu.TableRenderer3D = class {
  tier = null;
	scene = null;
	camera = null;
	renderer = null;
	canvas = null;
	card_shapes = null;  // Array of THREE.Shape with the cards drawn on them.
	back_shapes = null;  // Card back for each card.
	tichu_shapes = null;
	grand_shapes = null;
	made_shapes = null;
	broken_shapes = null;
	ready_shapes = null;
	play_shape = null;
	table_top = null;
	table_cards_drawn = null;  // Working count of cards drawn.
	spectate_view = false;
	cube = null;
	cube_light = null;
	see_all = false;
  constructor(tier) {
    this.tier = tier;
		this.canvas = S3.three1;

    this.botcontext = tier.botcontext;
    this.midcontext = tier.midcontext;
    this.topcontext = tier.topcontext;
  }

	Setup() {
    Math.seedrandom(S$.table_card_name);		
		// Render capability.
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(perspective_camera_angle, this.canvas.width/this.canvas.height, near_plane, 1000 );
		this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, antialias: true, alpha: true });
		this.renderer.setSize(this.canvas.width, this.canvas.height);
		
		this.DrawTable();
		this.DrawBackground();
		this.DrawCards();
		this.DrawStatusShapes();
		this.AddLights();
	}
	
	Redraw() {
		this.see_all = S$.player_tables[this.tier.player_name] === -1 && S$.see_all[this.tier.player_name]
		let table = S$.player_tables[this.tier.player_name];
		this.UpdateCubeLight();
		
		// Card drawing.
		for (let shape of this.back_shapes) {
			shape.position.set(1000, 0, 0);
		}
		this.blank_cards_drawn = 0;		
		this.DrawStatusSymbols();
		let longest_play_length = this.DrawCardsOnTable(table);
		this.DrawCardsInHand();
		this.DrawCardsTaken();
		this.DrawCardsNotPickedUp();
		this.DrawLockedPasses();

		this.SetTableCameraPosition(table, longest_play_length);
		
		this.renderer.render(this.scene, this.camera);	
	}
	
	AddLights() {
		this.scene.add(new THREE.AmbientLight(0xffffff, 0.3));		
		
		// Play button cube.
		let geometry = new THREE.BoxGeometry(cube_light_size, cube_light_size, cube_light_size);
		let image = this.BackgroundImage(Math.random(), 32, 150, 255, 128, 255);
		// Draw a play button on the cube.
    let context = image.getContext('2d');		
		SU.text(context, SF.SYMBOL_PLAY, 16, 24.5, '16pt sans-serif', "#000", 'center');
		
		let texture = new THREE.CanvasTexture(image);
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			lightMapIntensity: 0.1,
			lightMap: texture,
//			emissiveMap: texture,
//			specular: 0xff00ff,
//			side: THREE.DoubleSide,
			transparent: false
		});
		this.cube = new THREE.Mesh(geometry, material);
		this.cube.position.set(1000, 1000, cube_light_size/2);
		this.scene.add(this.cube);
		
		let light = new THREE.PointLight(0xffffff, 0.5, 0, 2);
		light.position.set(0, 0, 5);
		this.scene.add(light);

		this.cube_light = new THREE.PointLight(0xffffff, 0.5, 0, 0.1);
		this.cube_light.position.set(1000, 1000, cube_light_size*1.5);
		this.scene.add(this.cube_light);		
	}
	
	UpdateCubeLight() {
		if (S$.game_stage === SF.GAME_STAGE_END_GAME || S$.game_stage === SF.GAME_STAGE_END_HAND) {
			this.cube.position.set(0, 0, cube_light_size/2);
			this.cube_light.position.set(0, 0, cube_light_size*1.5);
			this.play_shape.position.set(1000, 0, 0);
			return;
		}
		if (S$.active_table === undefined || S$.active_table === null || S$.active_table < 0) {
			this.cube.position.set(1000, 0, 0);
			this.cube_light.position.set(1000, 0, 0);
			this.play_shape.position.set(1000, 0, 0);
			return;
		}
		let xy = this.TableXY(S$.active_table);
		const cube_distance = table_size*0.25;
//		this.cube.position.set(xy.x*cube_distance, xy.y*cube_distance, cube_light_size/2);
		this.cube_light.position.set(xy.x*cube_distance, xy.y*cube_distance, cube_light_size*1.5);
		// Just something determininstic for cube rotation.
//		this.cube.rotation.z = 0.3*(SU.S(S$.trick_history).length+SU.S(S$.trick).length);
		
		xy.x *= 0.06;  // Move to edge of table.
		xy.y *= 0.06;
		
		let cardMove = SU.RotateOnCenter(-play_shape_scale/2.5, -play_shape_scale/2.50, (S$.active_table-1)/4*PIx2);  // Account for card offset and rotation.
		xy.x += cardMove.x;
		xy.y += cardMove.y;
		
		//this.play_shape.rotation.z = -S$.active_table/4*PIx2;
		this.play_shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
		this.play_shape.position.set(xy.x*cube_distance, xy.y*cube_distance, 0.001);
		this.play_shape.renderOrder = -200;
		this.play_shape.rotateZ(-(S$.active_table-1)/4*PIx2);		
	}
	
	ToggleSpectateView() {
		this.spectate_view = !this.spectate_view;
		this.Redraw();
	}
	
	DisableSpectateView() {
		this.spectate_view = false;
	}
	
	SetTableCameraPosition(table, longest_play_length) {
		let height = 2;
		const setback = 2;
		const spectatesetback = 2;
		let looksetback = 0.5;
		
		// Keep the view rotation pointing up.
		this.camera.up.copy(UP_VECTOR);
		
		// Table A is down (0, -1). Then clockwise.
		// Spectator is to the left of table A.
		let xy = this.TableXY(table);
		if (this.spectate_view) {
			// Not actually spectate view. A player is trying to get a better view.
			xy.x -= 0.1;
			xy.y -= 0.1;
			this.camera.position.set(setback*xy.x*1.5, setback*xy.y*1.5, height*2);			
			this.camera.lookAt(new THREE.Vector3(looksetback*xy.x*2, looksetback*xy.y*2, 0));			
		} else if (table === undefined || table < 0) {
			// Spectator.
			this.camera.position.set(spectatesetback*xy.x*0.75, spectatesetback*xy.y*1.5, height*1.5);			
			this.camera.lookAt(new THREE.Vector3(looksetback*xy.x, looksetback*xy.y,0));			
		} else {
			if (longest_play_length > 5) {
				// Up to roughly double the height.
				let distance_modifier = 1+(longest_play_length-5)/10;
				height *= distance_modifier;
				looksetback *= distance_modifier;
			}
			this.camera.position.set(setback*xy.x, setback*xy.y, height);			
			this.camera.lookAt(new THREE.Vector3(looksetback*xy.x, looksetback*xy.y, 0));			
		}
	}
	
  // Looks up a card image.
  // Has handling for a casted phoenix.
  CardShape(card) {
    if (card >= SF.PHOENIX_RANGE) {
      card = SF.PHOENIX;
    }
		return this.card_shapes[card]
  }
	
	DrawCardsTrick(trick, plays_prior) {
		//let offset = 0.4;  // Base closeness to the player.
		let offset = plays_prior*0.2 + 0.2;
		//let offset = this.table_cards_drawn * 0.1;
//		offset += plays_prior*0.4;  // Pull back prior plays.
		const card_spacing = 0.3;
		let cards = trick.cards;
		let table = trick.table;
		if (!cards) {
			return;
		}
    cards = CardLogic.SortCards(cards);
		
    Math.seedrandom(SU.S(trick));		
		let noisex = Math.random()/20-0.025;
		let noisey = Math.random()/20-0.025;
		let noiserot = Math.random()/20-0.025;
		for (let i = 0; i < cards.length; i++) {
			let card = cards[i];
			let shape = this.CardShape(card);
			let x = (i - (cards.length-1)/2) * card_spacing;
			// Hack to fix ordering. Faster than figuring why they are backwards.
			if (table%2 == 1) x = -x;

			let xy = SU.RotateOnCenter(x, 0, -table/4*PIx2 + noiserot);
			let cardMove = SU.RotateOnCenter(-0.5, -0.5, table/4*PIx2);  // Account for card offset and rotation.
			let tablexy = this.TableXY(table);
			xy.x += tablexy.x*offset + cardMove.x + noisex;
			xy.y += tablexy.y*offset + cardMove.y + noisey;

			shape.position.set(xy.x, xy.y, this.table_cards_drawn/500+0.001);
  		shape.lookAt(shape.position.clone().add(UP_VECTOR));
			
			// OpenGL has problems around transparency artifacts overlaying 2D transparent objects.
			// renderOrder and depthWrite = false will address it.
			shape.renderOrder = 1000+this.table_cards_drawn;
			// Card should face the owner's seat.
			shape.setRotationFromQuaternion(NO_ROTATION);		
			shape.rotateZ(-table/4*PIx2-noiserot)
			//shape.rotateZ(rot)
			
			this.table_cards_drawn++;
		}
	}
	
	// {x, y} offset for a table.
	TableXY(table) {
		switch (table) {
		case 0:
			return {x: 0, y: -1};
		case 1:
			return {x: -1, y: -0};
		case 2:
			return {x: 0, y: 1};
		case 3:
			return {x: 1, y: 0};
		default:
			// Spectator.
			return {x: -1, y: -1};
		}
	}
	
	DrawCardsOnTable(table) {
		let longest_length = 0;
		for (let shape of this.card_shapes) {
			shape.position.set(1000, 0, 0);
		}
		
		if (S$.game_stage === SF.GAME_STAGE_GATHER/* || S$.game_stage === SF.GAME_STAGE_END_GAME*/) {
			// Draw a deck.
			for (let i = 0; i < SF.NUM_CARDS; i++) {
				let x = 0;
				let y = 0;
				let shape = this.back_shapes[this.blank_cards_drawn];
				shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
				this.blank_cards_drawn++;
				shape.position.set(-0.5, -0.5, i*0.005);
				shape.renderOrder = 500+this.blank_cards_drawn;
				shape.up.copy(UP_VECTOR);
			}
			if (S$.game_stage === SF.GAME_STAGE_GATHER) {
				return 0;
			}
		}
		
		let tricks = S$.trick;
		if (!tricks && S$.trick_history && S$.trick_history.length > 0
		    && (S$.game_stage === SF.GAME_STAGE_END_HAND || S$.game_stage === SF.GAME_STAGE_END_GAME)) {
		  // The hand ended. Show the last play on the table.
      tricks = S$.trick_history[S$.trick_history.length-1];
    }
		if (!tricks) {
			return;
		}
    if (S$.game_stage === SF.GAME_STAGE_TRADE && table >= 0 &&
        S$.picked_up[table]) {
      // Hide the history after picking up.
      return 0;
    }
		
		this.table_cards_drawn = 0;
		let passing_tables = [true, true, true, true];
		// Count the tricks played, to move those cards back (to still be seen).
		//let table_trick_counts = [0, 0, 0, 0];
		this.total_tricks = 0;		
		for (let trick of tricks) {
			if (!trick.pass && trick.cards) {
				this.total_tricks++;
				//table_trick_counts[trick.table]++;
			}
		}

		for (let trick of tricks) {
			if (trick.pass) {
				passing_tables[trick.table] = true;
			} else {
				passing_tables[trick.table] = false;
				//table_trick_counts[trick.table]--;
				this.total_tricks--;
				this.DrawCardsTrick(trick, this.total_tricks);
			}
			if (trick.cards && trick.cards.length > longest_length) {
				longest_length = trick.cards.length;
			}
		}
		return longest_length;
	}
	
	DrawCardsInHand() {
		if (!S$.cards) {
			return;
		}
		const card_spacing = 0.1;
		for (let table = 0; table < 4; table++) {
			let num_cards = S$.cards[table].length;
			if (S$.game_stage === SF.GAME_STAGE_TRADE) {
				if (S$.picked_up && S$.picked_up[table] === false) {
					num_cards = 8;
				}
				if (S$.passed_cards && S$.passed_cards[table]) {
					num_cards -= S$.passed_cards[table].length;
				}
			}
			if (num_cards > 0) {
				for (let i = 0; i < num_cards; i++) {
					let x = -(i - (num_cards - 0) / 2) * card_spacing;  // -0.5 to account for the card width = 1.
					let y = -table_size*0.68;
					let xy = SU.RotateOnCenter(x, y, table/4*PIx2);
					let cardMove = SU.RotateOnCenter(0.5, 0.5, table/4*PIx2);  // Account for card offset and rotation.
					xy.x += cardMove.x;
					xy.y += cardMove.y;
					
					let shape = this.back_shapes[this.blank_cards_drawn];
					if (!shape) return; // TODO fix overflow
					shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
					this.blank_cards_drawn++;
					shape.position.set(xy.x, xy.y, -0.3);
					shape.renderOrder = 400-this.blank_cards_drawn;
					shape.up.copy(UP_VECTOR);
					
					let tablexy = this.TableXY(table);
					
					// Minor bug here that the card text is in the wrong direction.
				  shape.lookAt(new THREE.Vector3(tablexy.x*8, tablexy.y*8, 2));
					shape.up.copy(UP_VECTOR);
					
					// Reverse the direction.
				  shape.lookAt(new THREE.Vector3(-tablexy.x*8+xy.x*2, -tablexy.y*8+xy.y*2, -3));
					shape.up.copy(UP_VECTOR);
					
				}
			}
		}
	}
	
	DrawCardsTaken() {
		if (!S$.taken_cards) {
			return;
		}
		const card_spacing = 0.1;
		for (let table = 0; table < 4; table++) {
			let num_cards = S$.taken_cards[table].length;
			if (num_cards > 0) {
				for (let i = 0; i < num_cards; i++) {
					//let x = table_size * 0.4 - i * card_spacing;
					let x = table_size * 0.4 - (num_cards-i) * card_spacing;  // Out to in.
					let y = -table_size*0.36;
					let xy = SU.RotateOnCenter(x, y, table/4*PIx2);
					let cardMove = SU.RotateOnCenter(-0.5, -0.5, table/4*PIx2);  // Account for card offset and rotation.
					xy.x += cardMove.x;
					xy.y += cardMove.y;
					
					let shape = this.back_shapes[this.blank_cards_drawn];
					if (!shape) return; // TODO fix overflow
					this.blank_cards_drawn++;
					shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
					shape.position.set(xy.x, xy.y, 0.01);
					shape.renderOrder = 300-this.blank_cards_drawn;
					shape.rotateZ(-table/4*PIx2);
				}
			}
		}
	}	
	
	DrawCardsNotPickedUp() {
    if (S$.game_stage !== SF.GAME_STAGE_TRADE) {
			return;
		}		
		let card_spacing = 0.1;
		if (this.see_all) {
			card_spacing = 0.22;
		}
		for (let table = 0; table < 4; table++) {
			let num_cards = S$.picked_up[table] ? 0 : 6;
			if (num_cards > 0) {
				for (let i = 0; i < num_cards; i++) {
					//let x = table_size * 0.4 - i * card_spacing;
					let x = (i - (num_cards - 1) / 2) * card_spacing;  // -0.5 to account for the card width = 1.
					let y = -table_size*0.20;
					let xy = SU.RotateOnCenter(x, y, table/4*PIx2);
					let cardMove = SU.RotateOnCenter(-0.5, -0.5, table/4*PIx2);  // Account for card offset and rotation.
					xy.x += cardMove.x;
					xy.y += cardMove.y;
					
					let shape;
					if (this.see_all) {
						shape = this.card_shapes[S$.cards[table][SF.HAND_SIZE-i-1]];
					} else {
						shape = this.back_shapes[this.blank_cards_drawn];
					}
					//let shape = this.back_shapes[this.blank_cards_drawn];
					if (!shape) return; // TODO fix overflow
					this.blank_cards_drawn++;
					shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
					shape.position.set(xy.x, xy.y, 0.01);
					shape.renderOrder = 600-this.blank_cards_drawn;
					shape.rotateZ(-table/4*PIx2);
				}
			}
		}
	}
	
	DrawLockedPasses() {
    if (S$.game_stage !== SF.GAME_STAGE_TRADE) {
			return;
		}		
		const card_spacing = 0.8;
		for (let table = 0; table < 4; table++) {
			let num_cards = S$.passed_cards[table].length;
			if (num_cards > 0) {
				for (let i = 0; i < num_cards; i++) {
					let x = (i - (num_cards - 1) / 2) * card_spacing;  // -0.5 to account for the card width = 1.
					let y = -table_size*0.32;
					if (i === 1) {
						// Pass across.
						y = -table_size*0.26;
					}
					let xy = SU.RotateOnCenter(x, y, table/4*PIx2);
					let cardMove = SU.RotateOnCenter(-0.5, -0.5, table/4*PIx2);  // Account for card offset and rotation.
					xy.x += cardMove.x;
					xy.y += cardMove.y;
					
//					let shape = this.back_shapes[this.blank_cards_drawn];
					let shape;
					if (this.see_all) {
						shape = this.card_shapes[S$.passed_cards[table][i]];
					} else {
						shape = this.back_shapes[this.blank_cards_drawn];
					}

					if (!shape) return; // TODO fix overflow
					this.blank_cards_drawn++;
					shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
					shape.position.set(xy.x, xy.y, 0.01);
					shape.renderOrder = 700-this.blank_cards_drawn;
					shape.rotateZ(-table/4*PIx2);
				}
			}
		}
	}	
	
	DrawTable() {
		// Table.
		let geometry = new THREE.BoxGeometry(table_size, table_size, table_height);
		//let material = new THREE.MeshBasicMaterial( {color: 0x00ff00} );
		let image = this.BackgroundImage(Math.random(), 4, 30, 150, 0, 100);
		let texture = new THREE.CanvasTexture(image);
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			//side: THREE.DoubleSide,
			//transparent: true
		});
		this.table_top = new THREE.Mesh(geometry, material);
		this.table_top.renderOrder = -1;
		this.table_top.position.set(0, 0, -table_height/2);
		this.camera.position.set(0, 0, 10);
		this.table_top.lookAt(this.camera.position);
		this.camera.lookAt(this.table_top.position);
		this.scene.add(this.table_top);
		
		// Table legs.
		for (let i = 0; i < 4; i++) {
			geometry = new THREE.BoxGeometry(table_size/10, table_size/10, table_legs_height);
			let texture = new THREE.CanvasTexture(image);
			let material = new THREE.MeshPhongMaterial({
			  map: texture,
				side: THREE.DoubleSide,
				transparent: true
			});
			let table_leg = new THREE.Mesh(geometry, material);
			let x = i % 2 == 0 ? -table_size/2.1 : table_size/2.1;
			let y = i / 2 >= 1 ? -table_size/2.1 : table_size/2.1;
			table_leg.position.set(x, y, -table_legs_height/2-0.001);
			//table_leg.render_order = i;
			this.scene.add(table_leg);
		}
	}
	
	
	DrawBackground() {
		const background_width = 20;
		const background_height = 20;
		//geometry = new THREE.SphereGeometry(background_size, 32, 32);
		let geometry = new THREE.BoxGeometry(background_width, background_width, background_height);
		let image = this.BackgroundImage(Math.random(), 1, 120, 190, 100, 150);
		let texture = new THREE.CanvasTexture(image);
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			side: THREE.DoubleSide,
			transparent: true
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.position.set(0, 0, background_height/2-table_legs_height);
		this.scene.add(mesh);		
	}
	
	DrawCards() {
		this.card_shapes = [];
		this.back_shapes = [];
		for (let card_image of SM.cards) {
			this.DrawCard(card_image);
		}
		for (let i = 0; i < this.card_shapes.length; i++) {
			this.AddCardBack();
		}
	}
	
	DrawCard(card_image) {
		let shape = new THREE.Shape();
		
		const size = 256;
    let image = document.createElement('canvas');
    image.width = size;
    image.height = size;
    var context = image.getContext('2d');
		
		
		shape.moveTo(0, 1);
		shape.lineTo(1, 1);
		shape.lineTo(1, 0);
		shape.lineTo(0, 0);

		let geometry = new THREE.ShapeGeometry(shape);
		
		context.drawImage(card_image, (size-card_image.width)/2, 0);
		
		let texture = new THREE.CanvasTexture(image);
		//texture.minFilter = THREE.LinearFilter;
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			transparent: true,
			depthWrite: false  // Transparency fix. Also see ordering fix.
		});
		
		let mesh = new THREE.Mesh(geometry, material);
		mesh.scale.set(card_scale, card_scale, card_scale)
		// Set offscreen to start.
		mesh.position.set(0, 0, 1000);
		//mesh.lookAt(this.camera.position);
		this.scene.add(mesh);
		this.card_shapes.push(mesh);
	}
	
	
	AddCardBack() {
		let shape = new THREE.Shape();
		
		const size = 256;
    let image = document.createElement('canvas');
    image.width = size;
    image.height = size;
    var context = image.getContext('2d');
		
		
		shape.moveTo(0, 1);
		shape.lineTo(1, 1);
		shape.lineTo(1, 0);
		shape.lineTo(0, 0);

		let geometry = new THREE.ShapeGeometry(shape);
		
		context.drawImage(SM.cardback, (size-SM.cardback.width)/2, 0);
		
		let texture = new THREE.CanvasTexture(image);
		//texture.minFilter = THREE.LinearFilter;
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			transparent: true,
			side: THREE.DoubleSide,			
			depthWrite: false  // Transparency fix. Also see ordering fix.
		});
		
		let mesh = new THREE.Mesh(geometry, material);
		mesh.scale.set(card_scale, card_scale, card_scale)
		// Set offscreen to start.
		mesh.position.set(0, 0, 1000);
		//mesh.lookAt(this.camera.position);
		this.scene.add(mesh);
		this.back_shapes.push(mesh);
	}	
	
	DrawStatusShape(image, shape_list) {
		let shape = new THREE.Shape();
		shape.moveTo(0, 1);
		shape.lineTo(1, 1);
		shape.lineTo(1, 0);
		shape.lineTo(0, 0);
		let geometry = new THREE.ShapeGeometry(shape);
		
		let texture = new THREE.CanvasTexture(image);
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			transparent: true,
			side: THREE.DoubleSide,			
			depthWrite: false  // Transparency fix. Also see ordering fix.
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.scale.set(2, 2, 2);
		mesh.renderOrder = 0;
		mesh.position.set(0, 0, 0.001);
		this.scene.add(mesh);
		shape_list.push(mesh);
	}
	
	DrawPlayShape() {
		let size = 1024;
    let play_image = document.createElement('canvas');
		play_image.width = size;
		play_image.height = size;
		let context = play_image.getContext('2d');
		//SU.text(context, SF.SYMBOL_PLAY, size/2, size*0.84, '180pt sans-serif', "rgba(255,255,255,0.35)", 'center');
	  //SU.rect(context, 0, 0, size, size, 'rgba(255,255,255,0.35)');
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(size/2, size/2);
    context.lineTo(0, size);
    context.closePath();
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fill();
		
		let shape = new THREE.Shape();
		shape.moveTo(0, 1);
		shape.lineTo(1, 1);
		shape.lineTo(1, 0);
//		shape.lineTo(1, 0.5);
		shape.lineTo(0, 0);
		let geometry = new THREE.ShapeGeometry(shape);
		
		let texture = new THREE.CanvasTexture(play_image);
		let material = new THREE.MeshPhongMaterial({
		  map: texture,
			transparent: true,
			side: THREE.DoubleSide,			
			depthWrite: false  // Transparency fix. Also see ordering fix.
		});
		let mesh = new THREE.Mesh(geometry, material);
		mesh.scale.set(2, 2, 2);
		mesh.renderOrder = 0;
		mesh.position.set(0, 0, 0.001);
		this.scene.add(mesh);
		
		this.play_shape = mesh;
		this.play_shape.scale.set(play_shape_scale, play_shape_scale, play_shape_scale);
	}
	
	DrawStatusShapes() {
		this.tichu_shapes = [];
		let size = 512;
    let tichu_image = document.createElement('canvas');
		tichu_image.width = size;
		tichu_image.height = size;
		let context = tichu_image.getContext('2d');
		SU.text(context, SF.SYMBOL_TICHU, size/2, size*0.84, '220pt sans-serif', "rgba(200,220,255,0.35)", 'center');
		for (let i = 0; i < 4; i++) {
			this.DrawStatusShape(tichu_image, this.tichu_shapes);
		}
		
		this.grand_shapes = [];
    let grand_image = document.createElement('canvas');
		grand_image.width = size;
		grand_image.height = size;
		context = grand_image.getContext('2d');
		SU.text(context, SF.SYMBOL_GRAND, size/2, size*0.84, '220pt sans-serif', "rgba(255,220,200,0.55)", 'center');
		for (let i = 0; i < 4; i++) {
			this.DrawStatusShape(grand_image, this.grand_shapes);
		}
		
		this.broken_shapes = [];
    let broken_image = document.createElement('canvas');
		broken_image.width = size;
		broken_image.height = size;
		context = broken_image.getContext('2d');
		//SU.text(context, SF.SYMBOL_X, size/2, size*0.84, '220pt sans-serif', "rgba(55,55,55,0.55)", 'center');
		SU.text(context, SF.SYMBOL_X, size/2, size*0.79, '150pt sans-serif', "rgba(128,128,128,1)", 'center');
		for (let i = 0; i < 4; i++) {
			this.DrawStatusShape(broken_image, this.broken_shapes);
		}
		
		this.made_shapes = [];
    let made_image = document.createElement('canvas');
		made_image.width = size;
		made_image.height = size;
		context = made_image.getContext('2d');
		//SU.text(context, SF.SYMBOL_CHECK, size/2, size*0.84, '220pt sans-serif', "rgba(255,255,255,0.55)", 'center');
		SU.text(context, SF.SYMBOL_CHECK, size/2, size*0.81, '170pt sans-serif', "rgba(200,200,200,1)", 'center');
		for (let i = 0; i < 4; i++) {
			this.DrawStatusShape(made_image, this.made_shapes);
		}
		
		this.ready_shapes = [];
    let ready_image = document.createElement('canvas');
		ready_image.width = size;
		ready_image.height = size;
		context = ready_image.getContext('2d');
		SU.text(context, SF.SYMBOL_PLAY, size/2, size*0.84, '180pt sans-serif', "rgba(255,255,255,1)", 'center');
	  SU.rectCorner(context, 25, size*0.25, size*0.4, size*0.5, size*0.5, undefined, '#FFF', 10);
		for (let i = 0; i < 4; i++) {
			this.DrawStatusShape(ready_image, this.ready_shapes);
		}
		
		this.DrawPlayShape();
/*
    let play_image = document.createElement('canvas');
		play_image.width = size;
		play_image.height = size;
		context = play_image.getContext('2d');
		SU.text(context, SF.SYMBOL_PLAY, size/2, size*0.84, '180pt sans-serif', "rgba(255,255,255,0.35)", 'center');
	  //SU.rectCorner(context, 25, size*0.25, size*0.4, size*0.5, size*0.5, undefined, '#FFF', 10);
		let temp_list = [];
		this.DrawStatusShape(play_image, temp_list);
		this.play_shape = temp_list[0];
		this.play_shape.scale.set(play_shape_scale, play_shape_scale, play_shape_scale);
*/		
	}
	
	DrawStatusSymbol(table, check_list, shape_list) {
		shape_list[table].position.set(1000, 0, 0.001);
		if (check_list && check_list[table]) {
			let x = 0;
			let y = -table_size*0.23;
			let xy = SU.RotateOnCenter(x, y, table/4*PIx2);
			let cardMove = SU.RotateOnCenter(-1, -1, table/4*PIx2);  // Account for card offset and rotation.
			xy.x += cardMove.x;
			xy.y += cardMove.y;
			let shape = shape_list[table];
			shape.setRotationFromQuaternion(NO_ROTATION);  // Reset.
			shape.position.set(xy.x, xy.y, 0.001);
			shape.rotateZ(-table/4*PIx2);
		}
	}
	
	DrawStatusSymbols() {
		for (let table = 0; table < 4; table++) {
			this.DrawStatusSymbol(table, S$.tichu, this.tichu_shapes);
		}		
		for (let table = 0; table < 4; table++) {
			this.DrawStatusSymbol(table, S$.grand_tichu, this.grand_shapes);
		}		
		for (let table = 0; table < 4; table++) {
			this.DrawStatusSymbol(table, S$.ready_tables, this.ready_shapes);
		}
		let made_list = [];
		let broken_list = [];
		for (let table = 0; table < 4; table++) {
			let made = false;
			let broken = false;
			if (S$.first_out !== null && (S$.tichu[table] || S$.grand_tichu[table])) {
				made = S$.first_out === table;
				broken = S$.first_out !== table;
			}
			made_list.push(made);
			broken_list.push(broken);
			this.DrawStatusSymbol(table, made_list, this.made_shapes);
			this.DrawStatusSymbol(table, broken_list, this.broken_shapes);
		}
	}
	
	BackgroundImage(seed, size_small, min_alpha, max_alpha, min_bright, max_bright) {
    let image_small = document.createElement('canvas');
		image_small.width = size_small;
		image_small.height = size_small;
		let context_small = image_small.getContext('2d');
		let imagedata = context_small.getImageData(0, 0, size_small, size_small);
		let data = imagedata.data;

		let r = fixColor(SU.r(seed, 8.21)*(max_bright-min_bright)+min_bright);
		let g = fixColor(SU.r(seed, 8.22)*(max_bright-min_bright)+min_bright);
		let b = fixColor(SU.r(seed, 8.23)*(max_bright-min_bright)+min_bright);
		
		let varyr = Math.round(SU.r(seed, 8.24)*80)*2;
		let varyg = Math.round(SU.r(seed, 8.25)*80)*2;
		let varyb = Math.round(SU.r(seed, 8.26)*80)*2;
		let varya = fixColor(Math.round(SU.r(seed, 8.27)*(max_alpha-min_alpha))+min_alpha);
		
		let start = 0;
		let rand = 10001;
		while (start < data.length) {
			data[start] = fixColor(r + SU.r(this.seed, rand++)*varyr-varyr/2);
			data[start+1] = fixColor(g + SU.r(this.seed, rand++)*varyg-varyg/2);
			data[start+2] = fixColor(b + SU.r(this.seed, rand++)*varyb-varyb/2);
			//data[start+3] = fixColor(SU.r(this.seed, rand++)*varya);
			data[start+3] = varya;
			start += 4;
		}
		//this.SmoothEdges(data, size_small);
		context_small.putImageData(imagedata, 0, 0)
		//SU.rect(context_small, 0, 0, size_small, size_small, "#F00");
		return image_small;		
	}
	
};
})();
