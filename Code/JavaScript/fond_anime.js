
// Transmet en continu la position de la souris au fond animé (iframe Godot).
//
// L'iframe du fond utilise « pointer-events: none » : elle ne reçoit donc
// aucun événement réel de la part du navigateur. Le moteur Godot écoute
// pourtant « pointermove » sur la fenêtre de son document, on fabrique donc
// les événements nous-mêmes et on les lui envoie (même origine obligatoire).
//
// Les mouvements sont aussi relevés dans l'iframe « #conteneur » : elle
// recouvre presque toute la page, donc sans cela le fond ne bougerait que
// lorsque la souris passe sur les marges ou la navigation.

const fondAnime = document.getElementById('fond_ecran_anime');
const conteneur = document.getElementById('conteneur');

if (fondAnime) {
	let fenetreFond = null;      // Fenêtre du document Godot.
	let dernierePosition = null; // Dernière position relevée dans la page.
	let animation = 0;           // Identifiant du requestAnimationFrame.

	// Récupère la fenêtre du fond animé (accessible uniquement en même origine).
	function connecterFond() {
		try {
			if (!fondAnime.contentDocument) return; // Pas encore chargé.
			fenetreFond = fondAnime.contentWindow;
		} catch (erreur) {
			console.warn('fond_anime.js : iframe du fond inaccessible (origine différente).', erreur);
			fenetreFond = null;
		}
	}

	// Envoie la dernière position connue à Godot (au plus une fois par image).
	function envoyerPosition() {
		animation = 0;
		if (!fenetreFond || !dernierePosition) return;

		const { x, y, dx, dy, pression } = dernierePosition;
		dernierePosition = null;

		const options = {
			bubbles: true,
			cancelable: true,
			clientX: x,
			clientY: y,
			screenX: x,
			screenY: y,
			movementX: dx,
			movementY: dy,
			pressure: pression,
			pointerId: 1,
			pointerType: 'mouse',
			isPrimary: true,
			button: -1,
			buttons: 0
		};

		let evenement;
		try {
			evenement = new PointerEvent('pointermove', options);
		} catch (erreur) { // Navigateur sans PointerEvent.
			evenement = new MouseEvent('pointermove', options);
		}

		// movementX/movementY ne sont pas toujours lus depuis les options.
		try {
			Object.defineProperty(evenement, 'movementX', { value: dx });
			Object.defineProperty(evenement, 'movementY', { value: dy });
		} catch (erreur) { /* Les valeurs par défaut suffiront. */ }

		fenetreFond.dispatchEvent(evenement);
	}

	// Écoute la souris dans un document et convertit sa position en
	// coordonnées de la fenêtre principale (le fond est en position fixe).
	// « positionDocument » renvoie le coin haut-gauche du document écouté.
	function ecouterSouris(documentEcoute, positionDocument) {
		documentEcoute.addEventListener('pointermove', (evenement) => {
			const coin = positionDocument();
			dernierePosition = {
				x: coin.left + evenement.clientX,
				y: coin.top + evenement.clientY,
				dx: evenement.movementX || 0,
				dy: evenement.movementY || 0,
				pression: evenement.pressure || 0
			};
			if (!animation) {
				animation = requestAnimationFrame(envoyerPosition);
			}
		}, { passive: true });
	}

	// La page principale commence au coin haut-gauche de la fenêtre.
	ecouterSouris(document, () => ({ left: 0, top: 0 }));

	// Les pages secondaires sont décalées par la navigation et les marges.
	function connecterConteneur() {
		if (!conteneur) return;
		try {
			const documentConteneur = conteneur.contentDocument;
			if (!documentConteneur) return;
			ecouterSouris(documentConteneur, () => conteneur.getBoundingClientRect());
		} catch (erreur) {
			console.warn('fond_anime.js : iframe du conteneur inaccessible (origine différente).', erreur);
		}
	}

	connecterFond();
	fondAnime.addEventListener('load', connecterFond);

	if (conteneur) {
		connecterConteneur();
		// Nouveau document à chaque changement d'onglet.
		conteneur.addEventListener('load', connecterConteneur);
	}
}
