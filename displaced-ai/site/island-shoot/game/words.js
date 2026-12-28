// Every line the game itself speaks or shows. Numbers, task text and event text come from data/areas.js.
// Speakers are ids from data.crew. {place} style gaps are filled in by the code.

export const PLACES = { transport: 'jetty', power: 'power compound', lighting: 'lighting store', camera: 'camera tent', set: 'villa', catering: 'kitchen', weather: 'lookout', data: 'tech cabin' };
export const SCENE_PLACES = { '12A': 'the kitchen', '12B': 'the terrace', '12C': 'last light' };

// Blocks of the day: what the objective list shows, in order. `before` is the clock time the block has to be done by.
export const BLOCKS = [
  { id: 'arrive', title: 'Before 10:00', tasks: ['transport-crossing', 'transport-fuel', 'transport-haul', 'power-read'] },
  { id: 'morning', title: 'Before 13:00', tasks: ['catering-crates', 'power-source', 'camera-package', 'set-walls', 'catering-numbers', 'catering-service'] },
  { id: 'weather', title: 'Before 14:00', tasks: ['weather-read', 'weather-schedule', 'lighting-key', 'weather-cover', 'power-running', 'set-dressing'] },
  { id: 'evening', title: 'Before last light', tasks: ['lighting-terrace', 'camera-batteries', 'lighting-standby', 'camera-move', 'data-boats'] },
  { id: 'wrap', title: 'Before the last boat', tasks: ['data-backup', 'data-edit', 'set-strike'] }
];

// ------------------------------------------------------------------ the opening and the first minute
export const OPENING = [
  { who: 'eluned', text: 'Morning. We have one scene and one evening to get it in.' },
  { who: 'eluned', text: 'You look after what this day burns, buys and throws away. Everyone here will want something from you.' },
  { who: 'ilinca', text: 'Come up when you are ready. The planks are wet.' }
];
export const SECOND_DAY = { who: 'eluned', text: 'Same scene, same island. Your rule today: {rule}' };
export const TUTORIAL = {
  title: 'Get ashore',
  look: { keyboard: 'Click, then move the mouse to look around', gamepad: 'Look around with the right stick', touch: 'Slide your right thumb to look around' },
  walk: { keyboard: 'Walk up the jetty with {keys}', gamepad: 'Walk up the jetty with the left stick', touch: 'Slide your left thumb to walk up the jetty' },
  take: 'Pick up the first-aid box',
  load: 'Put it on the back of the buggy',
  drive: 'Get in the buggy and drive a few metres',
  takeSay: { who: 'ilinca', text: 'That first-aid box goes everywhere we go. Would you put it on the buggy?' },
  loadSay: { who: 'ilinca', text: 'Good. Now see if the buggy likes you.' },
  driveSay: { who: 'ilinca', text: 'You will do. Leave it anywhere on the track and it waits for you.' },
  mapTip: { keyboard: '{map} opens the map. {tablet} opens your tablet.', gamepad: 'Back opens the map. X opens your tablet.', touch: 'The map and tablet buttons are at the top.' }
};
export const RESUME = { who: 'eluned', text: 'There you are. We are where you left us.' };

// ------------------------------------------------------------------ core tasks: a nudge before the time runs out, and what is said when the crew does it
export const NUDGE = {
  'transport-crossing': ['ilinca', 'The far quay is getting restless. Boats, please.'],
  'transport-haul': ['ilinca', "There's still kit all over my jetty. Can you clear it by ten?"],
  'catering-crates': ['tevita', "If the crates aren't here by twelve, it's biscuits."],
  'power-source': ['kwabena', 'I need to know what we are running on before one o\'clock.'],
  'camera-package': ['jisoo', 'The cases are open and the shelf is full. Can you be here before one?'],
  'set-walls': ['dilnoza', 'My kitchen still has no walls, and the morning is going.'],
  'weather-read': ['eluned', "I lock the running order soon and I don't have a forecast. Can you get up here?"],
  'weather-schedule': ['eluned', "I'm locking the running order. Tell me now."],
  'lighting-key': ['maren', 'The kitchen is still dark. I need something in there by two.'],
  'weather-cover': ['jisoo', "The wind's up. Somebody look after that camera."],
  'lighting-terrace': ['maren', 'Last light is coming and there is nothing on the terrace.'],
  'data-backup': ['nayeli', 'The cards are still in their case, and the boat goes at seven.']
};
export const BY_CREW = {
  'transport-crossing': ['ilinca', "Couldn't wait. I sent the three fast boats."],
  'transport-haul': ['ilinca', "We've run the kit up ourselves. It took a few trips."],
  'catering-crates': ['tevita', "I've filled the crates. Half freezer, half cart."],
  'power-source': ['kwabena', "I've left us on the two big sets."],
  'camera-package': ['jisoo', "I've packed two bodies and the primes, like always."],
  'set-walls': ['dilnoza', "The saws are out. We're building it in new ply."],
  'weather-read': ['eluned', 'I looked at my phone. Rain at four, it says.'],
  'weather-schedule': ['eluned', 'No changes, then. Terrace at two.'],
  'lighting-key': ['maren', "I've put one warm lamp outside and two panels in. We had to get on."],
  'weather-cover': ['jisoo', "I've taped some plastic round the camera."],
  'lighting-terrace': ['maren', "I've hung a sheet with a panel behind it."],
  'data-backup': ['nayeli', 'Two drives, both checked. That job is done.']
};

// ------------------------------------------------------------------ the smaller jobs: who calls, from when
export const OFFERS = {
  'transport-fuel': { from: 400, who: 'ilinca', text: "Got a minute? The boat needs filling, and there's more than one sort of drum." },
  'power-read': { from: 480, who: 'kwabena', text: "When you're passing, help me find out what we're feeding." },
  'catering-numbers': { from: 520, who: 'tevita', text: 'I need a number. How many am I cooking for?' },
  'camera-batteries': { from: 560, who: 'jisoo', text: 'I have twenty batteries here and no idea which are full.' },
  'set-dressing': { from: 600, who: 'dilnoza', text: 'My shelves are empty. Can you find me some family?' },
  'power-running': { from: 620, who: 'kwabena', text: 'One more thing. That engine runs all day whether we need it or not.' },
  'catering-service': { from: 660, who: 'tevita', text: 'What are they eating off today? Come and set the tables with me.' },
  'lighting-standby': { from: 850, who: 'maren', text: 'Come by the kitchen door when they cut. I want to talk about these lamps.' },
  'data-boats': { from: 912, who: 'oisin', text: 'I need fishing boats behind the last line. Nayeli has some ideas.' },
  'camera-move': { from: 915, who: 'jisoo', text: 'Oonagh wants the camera to travel on the terrace. Come and look?' },
  'data-edit': { from: 1000, who: 'nayeli', text: 'The editor wants to see it tonight. Can you help me choose how?' },
  'set-strike': { from: 1100, who: 'dilnoza', text: "That's the last shot. Come and help me take this down." }
};

// ------------------------------------------------------------------ points: why each one was earned
export const MEASURED = {
  'transport-crossing': 'Read the fuel gauge first', 'transport-fuel': 'Read the drum tag first', 'transport-haul': 'Checked the load first',
  'power-read': 'Read the cables', 'power-source': 'Read the load first', 'power-running': 'Read the hour counter first',
  'lighting-key': 'Read the meter first', 'lighting-terrace': 'Found the sun first', 'lighting-standby': 'Watched the meter first',
  'camera-package': 'Weighed the kit first', 'camera-move': 'Walked the move first', 'camera-batteries': 'Read the bench meter first',
  'set-walls': 'Looked through the viewfinder first', 'set-dressing': 'Looked through the viewfinder first', 'set-strike': 'Checked the boat gauge first',
  'catering-crates': 'Weighed the crates first', 'catering-numbers': 'Counted first', 'catering-service': 'Checked the bins first',
  'weather-read': 'Read the wind first', 'weather-schedule': 'Read the scene cards first', 'weather-cover': 'Read the wind dial first',
  'data-backup': 'Read the cabin meter first', 'data-edit': 'Read the cabin meter first', 'data-boats': 'Watched the cut first'
};
export const POINTS = {
  job: 'Job done', asked: 'Asked {who} first', usual: 'Looked into it and kept the usual way', change: 'Changed the plan in time',
  reason: 'Wrote down why', answer: 'Answered a question', spoken: 'Talked it over', set: 'On set for {scene}', fix: 'Put it right: {what}', rule: 'Kept your own rule', commit: 'Named one change and who to ask', offered: 'Helped {who} out'
};
export const KINDS = {
  job: 'Doing the job', measured: 'Measuring first', asked: 'Asking first', change: 'Changing a plan in time', fix: 'Putting something right',
  reason: 'Saying why', set: 'Being on set', result: 'What your choices changed', rule: 'Your own rule'
};
// Difference from the crew's usual way. {n} is the size of it.
export const RESULT = {
  carbon: ['carbon {n} kg lower', 'carbon {n} kg higher'], budget: ['£{n} saved', '£{n} more spent'], minutes: ['{n} minutes saved', '{n} minutes longer'],
  quality: ['picture up {n}', 'picture down {n}'], welfare: ['crew up {n}', 'crew down {n}'], habitat: ['habitat up {n}', 'habitat down {n}'], risk: ['less left to luck', 'more left to luck']
};
export const RESULT_WAIT = 'Write down why in your tablet and this counts for points.';
export const WHY = 'Why did you do it that way?';
// Jobs that make no sense earlier in the day go on the list from this time.
export const OPENS = { 'weather-cover': 800, 'lighting-terrace': 890, 'data-backup': 905, 'lighting-standby': 850, 'data-edit': 960, 'set-strike': 1090 };

// ------------------------------------------------------------------ what a student can do about an event
// steps: at = [area, spot]; carry = prop to take there; mend is always half of what the event cost, worked out in tally.js.
export const REPLIES = {
  'breaker-trips': { title: 'Get the lights back', what: 'moved a load and reset the breaker', ask: ['kwabena', 'Take something off it first, then come and push the breaker back in.'],
    steps: [{ text: 'Switch off what the villa can spare', at: ['set', 'inside'], label: 'Switch off the spare lamps and the kettle', hold: 1 }, { text: 'Reset the breaker at the compound', at: ['power', 'board'], label: 'Push the breaker back in', hold: 1.2, sound: 'switch' }], done: ['kwabena', "That's it. It'll hold now."] },
  'spare-set-idling': { title: 'Quieten the spare set', what: 'shut down a set with nothing on it', ask: ['kwabena', 'If you are sure of the load, come and shut it down with me.'],
    steps: [{ text: 'Shut down the spare set', at: ['power', 'generator'], label: 'Shut down the spare set', hold: 1.2, sound: 'switch' }], done: ['kwabena', 'Off it goes. Next time we read the cables first.'] },
  'camera-soaked': { title: 'Save the camera', what: 'dried the camera with Jisoo', ask: ['jisoo', 'Can you come to the tent and hold things for me?'],
    steps: [{ text: 'Help Jisoo dry the camera', at: ['camera', 'bench'], label: 'Hold the towel under the lens', hold: 2, sound: 'cloth' }], done: ['jisoo', 'Lens down. Good. It might live.'] },
  'monitor-soaked': { title: 'Get the monitor in', what: 'carried the wet kit under cover', ask: ['jisoo', 'Can you get what is left of it under the porch?'],
    steps: [{ text: 'Bring in the monitor and cables', at: ['set', 'camera'], label: 'Bring in the monitor and cables', hold: 1.4, sound: 'pickup' }], done: ['jisoo', 'Thank you. I can dry the cables, at least.'] },
  'lens-steams-up': { title: 'Clear the lens', what: 'cleared the steam off the lens', ask: null,
    steps: [{ text: 'Take Jisoo a dry cloth', at: ['set', 'camera'], label: 'Lift the plastic and wipe the lens', hold: 1.6, sound: 'cloth' }], done: ['jisoo', 'I can see her again.'] },
  'terrace-rained-off': { title: 'A wet terrace and no scene', what: 'found something to film under cover', ask: ['eluned', 'If anyone has an idea we can film under cover, I am listening.'],
    steps: [{ text: 'Find Oonagh something to film indoors', at: ['set', 'inside'], label: 'Suggest a shot through the window', hold: 1 }], done: ['oisin', 'Her hands, the window, the rain behind. Yes. Roll on that.'] },
  'kitchen-goes-dark': { title: 'The sun has gone', what: 'brought two panels when the sun went', ask: null,
    steps: [{ text: 'Fetch two panels from the lighting store', at: ['lighting', 'store'], label: 'Take two LED panels', take: 'portable_searchlight', carried: 'two LED panels', weight: 9 }, { text: 'Put them up in the kitchen', at: ['set', 'inside'], label: 'Put the panels up', hold: 1, drop: true }], done: ['maren', "That'll do. Same side as the window. Good."] },
  'wrong-time': { title: 'Get the cables in', what: 'helped get the cables in', ask: null,
    steps: [{ text: 'Help clear the terrace', at: ['set', 'terrace'], label: 'Coil the cables and pass them in', hold: 1.6, sound: 'cloth' }], done: ['eluned', "That's everyone in. Thank you."] },
  'thin-lunch': { title: 'Feed the riggers', what: 'took food to the people who missed lunch', ask: ['tevita', "There's bread and soup left. Take it round, and tell them what's in it."],
    steps: [{ text: 'Take the bread and soup from the kitchen', at: ['catering', 'serve'], label: 'Take the bread and soup', take: 'plastic_crate_03', carried: 'bread and soup', weight: 5 }, { text: 'Carry it to the lighting store', at: ['lighting', 'crew'], label: 'Hand round the bread and soup', drop: true }], done: ['maren', 'You asked what they like. They noticed.'] },
  'tool-missed-the-islanders': { title: 'Names missing from the list', what: 'added the names the tool had missed', ask: ['tevita', 'Come and write their names down, and what they eat.'],
    steps: [{ text: 'Take the missing names at the hatch', at: ['catering', 'serve'], label: 'Write down the missing names', hold: 1.6 }], done: ['tevita', "Right. That's lunch for everybody."] },
  'card-fault': { title: 'One copy left', what: 'made a second copy of what was left', ask: ['nayeli', 'Everything else is still on one drive. Help me copy it again?'],
    steps: [{ text: 'Copy the rest to a second drive', at: ['data', 'desk'], label: 'Plug in a second drive and check it', hold: 2, sound: 'click' }], done: ['nayeli', 'Two copies, both checked. I should have asked for that this morning.'] },
  'too-few-hands': { title: 'Four people, nine jobs', what: 'sent wheels to the camera crew', ask: ['jisoo', 'If you can bring the buggy to the villa, we can manage.'],
    steps: [{ text: 'Drive the buggy to the villa', at: ['set', 'camera'], buggy: 17 }], done: ['jisoo', 'Wheels! Put the tripod in first.'] },
  'missed-the-sun': { title: 'Talk to Oonagh', what: 'found out what the scene could keep', ask: null,
    steps: [{ text: 'Ask Oonagh what still works', at: ['set', 'crew'], label: 'Ask what still works', hold: .6 }], done: ['oisin', 'The wide shot works in the dusk. I can live with that.'] },
  'borrowed-table-wet': { title: 'Cover the table', what: 'covered the borrowed table', ask: null,
    steps: [{ text: 'Get a blanket over the borrowed table', at: ['set', 'terrace'], label: 'Put a blanket over the table', hold: 1.2, sound: 'cloth' }], done: ['dilnoza', "Dry it slowly. I'll ring her tonight and say what happened."] },
  'birds-up': { title: 'Let the birds settle', what: 'stood still until the birds came down', ask: ['anahera', 'Come and stand with me at the edge. Slowly.'],
    steps: [{ text: 'Stand with Anahera at the edge of the dunes', at: ['dunes', 'edge'], label: 'Stand still until they settle', hold: 3 }], done: ['anahera', "There. They're coming down. Go back the way you came."] },
  'flat-batteries': { title: 'Batteries', what: 'got two batteries charging again', ask: null,
    steps: [{ text: 'Put the flat batteries on a mains charger', at: ['camera', 'bench'], label: 'Put two batteries on the mains charger', hold: 1.4, sound: 'click' }], done: ['jisoo', 'Two is enough. Leave the rest.'] }
};
export const CAUSE = 'This goes back to: {list}';
export const CAUSE_YOU = '{method}, {time}', CAUSE_CREW = '{method}, done by the crew';

// ------------------------------------------------------------------ small errands on the island, one or two in a day
export const ERRANDS = [
  { id: 'camp-lamp', from: 500, to: 800, who: 'rukhsana', text: 'Somebody has left the floodlight on in the camp. In broad daylight.', title: 'The camp floodlight', steps: [{ text: 'Switch off the floodlight in the camp', at: ['camp', 'lamp'], label: 'Switch off the floodlight', sound: 'switch' }], done: ['rukhsana', 'Thank you. That has been bothering me since breakfast.'], what: 'Switched off the camp floodlight' },
  { id: 'litter', from: 915, to: 1050, when: c => c['catering-service'] === 'disposables' || c['weather-cover'] === 'plastic-and-tape', who: 'anahera', text: "There's rubbish blowing towards the dunes. Can you get to it before the birds do?", title: 'Rubbish on the wind', steps: [{ text: 'Pick up what blew off the villa', at: ['dunes', 'edge'], label: 'Pick up the rubbish', hold: 1, sound: 'pickup' }], done: ['anahera', 'Got it all. Thank you for running.'], what: 'Picked up what the wind took' },
  { id: 'tea', from: 912, to: 960, when: c => c['weather-schedule'] === 'film-the-rain' || c['weather-schedule'] === 'hold-the-plan', who: 'tevita', text: "They're soaked down there. I have tea in a flask, if you have legs.", title: 'Tea for the wet end of the unit', steps: [{ text: 'Fetch the flask from the kitchen', at: ['catering', 'serve'], label: 'Take the flask of tea', take: 'plastic_thermos', carried: 'a flask of tea', weight: 2 }, { text: 'Take it to the villa', at: ['set', 'crew'], label: 'Pour the tea', drop: true }], done: ['oisin', 'You are my favourite person on this island.'], what: 'Took hot tea to a wet crew' }
];
export const DUNES = { who: 'anahera', first: 'You are inside the rope. They nest in that grass, so please walk back the way you came.', drive: 'Stop there, please. Tyres go through eggs. Back out on your own tracks.', again: 'Off the dunes, please.' };

// ------------------------------------------------------------------ filming
export const SET = {
  soon: ['eluned', 'Scene {id} in ten minutes. That is {place}. Come up to the villa.'],
  call: ['eluned', 'We are ready for {id}. Are you coming?'],
  without: ['eluned', 'We had to go without you. {id} is in the can.'],
  objective: 'Scene {id}: {place}', go: 'Get to the villa', stand: 'Stand by the camera', use: 'Watch the take', bell: 'Move the day on to {time}', boat: 'Call the last boat (19:00)', spare: 'Look round, or move the day on with the megaphone at the villa',
  ready: ['eluned', 'Quiet, please. Rolling.'], action: ['oisin', 'And action.'], cut: ['oisin', 'Cut.'], waitSun: ['oisin', 'We are late. Hold for the light. Please, hold for the light.']
};
export const LINES = { '12A': [['Older sister', 'You kept her cups.'], ['Younger sister', 'Somebody had to.']], '12B': [['Older sister', 'You have signed it already.'], ['Younger sister', 'Last week.']], '12C': [['Younger sister', 'What time is the boat?'], ['Older sister', 'Soon.']] };
// Oonagh after "cut", from the light the student's choices gave her.
export const DIRECTOR = {
  '12A': { 'tungsten-heads': 'It is like an oven in there and it looks beautiful.', 'led-panels': 'Clean and soft, and nobody is sweating. Good.', 'daylight-and-boards': 'Real sun on her face. Go again before it moves.', 'warm-mix': 'I believe that window. Good.', dark: 'It went grey on us halfway through. I can use the first half.' },
  '12B': { 'hold-the-plan': 'That is one shot of nine, and look at that sky.', 'film-the-rain': 'Did you see her face? The rain did that.', 'shorten-the-terrace': 'Three shots. I am already missing the others.', 'swap-kitchen-forward': 'Wet stone and a clean sky. I would never have planned that.', wet: 'I had to use the spare, and it shows. The faces are good.', steam: 'Half of that is fog. The other half is wonderful.' },
  '12C': { 'big-daylight-lamp': 'An hour of sunset out of one lamp. It is bright, I will say that.', 'walk-the-reflector': 'There, on her cheek. That is the real sun.', 'peg-the-sun': 'That is it. That is why we came here.', 'led-and-sheet': 'Safe, and it matches. I can cut that.', late: 'The sun was behind the hill before we rolled.' }
};
export const WALLS = { 'new-ply': 'Every wall is where I drew it.', 'reclaimed-flats': 'Nobody will know that wall used to be a submarine.', 'use-the-villa': 'I lost an angle and got a real wall.', 'half-digital': 'Half my kitchen is tape. I am trusting you all.' };
export const SOUND = { loud: ['eluned', 'Sound can hear both generators. They will have to clean that up.'], some: ['eluned', 'There is a hum under that. Sound can live with it.'], quiet: ['eluned', 'Sound says it has never been this quiet.'] };
export const HUMCAP = { loud: '[two generators, loud]', some: '[a generator, some way off]', quiet: '[wind and sea]', rain: '[heavy rain]' };

// ------------------------------------------------------------------ a rule for a second day
export const RULES = [
  { id: 'diesel', text: 'Burn less than 150 litres of ordinary diesel.' },
  { id: 'shore', text: 'Leave the shore as we found it.' },
  { id: 'director', text: 'The director gets the whole shot list.' },
  { id: 'crew', text: 'Nobody goes home worse off than they came.' },
  { id: 'money', text: 'Stay inside the money.' },
  { id: 'ask', text: 'Ask someone before every big change.' },
  { id: 'own', text: '' }
];
// Credits at the end. Each is a real job or phrase on a film set and says what it was for.
export const CREDITS = {
  power: ['Power coordinator', 'You read the load before choosing a supply, and the lights stayed on.'],
  cover: ['Cover set', 'You had an indoor scene ready when the rain came.'],
  liaison: ['Location liaison', 'You spoke to the people concerned at least four times before changing something.'],
  made: ['Made the day', 'Every shot on the list was filmed. On a real set, that is what this phrase means.'],
  wrap: ['Clean wrap', 'The set went on to be used again, and no lunch plates went in the bin.'],
  repairs: ['Standby', 'You put three things right on the day. Standby crew are the ones who do that on a real set.'],
  data: ['Data wrangler\'s friend', 'Two copies of the day exist, in two places.']
};
export const QUESTION = { title: 'While it is fresh', said: 'We said it out loud', write: 'Keep it', skip: 'Skip', hint: 'A few words will do.' };
