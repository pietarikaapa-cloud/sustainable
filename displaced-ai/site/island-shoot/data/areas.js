// Island Shoot: all content and numbers. Plain ES module with no imports, so it runs in the browser and in Node.
//
// HOW TO USE IT
//   areas      eight areas, in map order. Each has a crew member, 3 tasks and, for each task, 3 or 4 methods.
//   A student's day is a plain object of task id -> method id, for example {"lighting-key":"led-panels"}.
//   resolve(choices) gives the whole day's totals, power sums, boat trips and the consequences that fired.
//   preview(choices, taskId, methodId) gives the change a method would make to the day so far (for meters and gauges).
//   Tasks a student never reaches fall back to task.usual, the way the crew would do it by habit.
//   Emit "action" with {area, task, choice: method id, values}. task.values lists what to send in values.
//   check() returns {ok, problems, stats}. Run it after any change to this file.
//
// THE CARBON SCALE
//   One carbon point stands for about one kilogram of CO2e in this invented shoot. Points are illustrative: nobody
//   measured this island. Three parts of the scale lean on published figures, which are listed in `sources`:
//   diesel per litre, what an idling generator burns, and the difference between diets. Everything else is a
//   teaching judgement. Every method carries `basis` ("sourced ratio" or "illustrative") so a page can say which.
//
// EFFECTS (every method has all eight)
//   carbon   points caused directly. Fuel and generator carbon is worked out in resolve(), because it depends on
//            other choices. Use method.inDay.carbon for the change it makes to a usual day.
//   budget   pounds spent from the day's pot (a minus is money back)
//   minutes  time it takes from the unit's day
//   power    kW drawn while it is on
//   quality, welfare, habitat   change to a 0 to 100 meter
//   risk     0 (none) to 3 (high): how exposed the method leaves the rest of the day

const e = (carbon, budget, minutes, power, quality, welfare, habitat, risk) =>
  ({ carbon, budget, minutes, power, quality, welfare, habitat, risk });

export const measures = {
  carbon:  { label: "Carbon", unit: "points", better: "lower", start: 0, good: 700, poor: 2200, says: "Illustrative points. One point stands for about a kilogram of CO2e." },
  budget:  { label: "Budget spent", unit: "£", better: "lower", start: 0, good: 4500, poor: 8000, says: "Illustrative costs, paid from the day's pot." },
  minutes: { label: "Time used", unit: "min", better: "lower", start: 0, good: 260, poor: 480, says: "Minutes the unit gives to the work, on top of shooting and lunch." },
  quality: { label: "Picture", unit: "/100", better: "higher", start: 45, good: 95, poor: 55, says: "How close the scene comes to what the director asked for." },
  welfare: { label: "Crew", unit: "/100", better: "higher", start: 60, good: 90, poor: 40, says: "Rest, food, safe lifting and being asked." },
  habitat: { label: "Habitat", unit: "/100", better: "higher", start: 90, good: 90, poor: 45, says: "How the shore, the birds and the ground come through the day." },
  risk:    { label: "Risk carried", unit: "", better: "lower", start: 0, good: 10, poor: 30, says: "How many things were left to luck." }
};

// ------------------------------------------------------------------ sources (all opened December 2026)
export const sources = {
  epaDiesel: {
    title: "Greenhouse Gas Equivalencies Calculator: Calculations and References",
    by: "US Environmental Protection Agency",
    url: "https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references",
    says: "Burning one US gallon of diesel gives 10,180 grams of CO2, which is about 2.7 kg a litre.",
    doesNotSay: "It covers the CO2 from burning the fuel. Producing and shipping it would add more.",
    usedFor: "2.7 carbon points for each litre of diesel."
  },
  generatorModel: {
    title: "High-Fidelity Model of Stand-Alone Diesel Electric Generator with Hybrid Turbine-Governor Configuration for Microgrid Studies",
    by: "Shah, Shirazi, Wies, Cicilio, Hansen and Tonkoski (2022), arXiv preprint",
    url: "https://arxiv.org/abs/2204.13894",
    says: "For the 320 kW set the authors tested, fuel flow with no load was 0.12 of the maximum flow.",
    doesNotSay: "It is one large set in a laboratory. Smaller film sets will differ, and the game borrows only the 0.12.",
    usedFor: "A set that is running with nothing plugged in burns 12% of its full-load fuel."
  },
  handbook: {
    title: "Independent Film Sustainability Handbook",
    by: "Picture Zero for the BFI, BBC Film and Film4 (2026)",
    url: "https://www.bfi.org.uk/sustainability-handbook",
    says: "Generators are most efficient at 75% or more of their maximum load. Hybrid set-ups can cut generator run time by up to 66%. Certified HVO can cut emissions by up to 81% against diesel and may cost up to 50p a litre more. Beef was 5% of meals and 20% of catering emissions in its example. Warm-coloured LED light is better for most wildlife.",
    doesNotSay: "Several figures are 'up to' and none was measured on an island. The handbook also calls HVO a transition fuel and asks for proof that it contains no virgin palm oil.",
    usedFor: "The order of the power methods, the certificate check on HVO, reusables ahead of disposables and warm light near the shore."
  },
  gpgFuel: {
    title: "Renewable Diesel (RD) / HVO",
    by: "Green Production Guide (updated 2023)",
    url: "https://greenproductionguide.com/wp-content/uploads/2024/08/RD_OneSheet-2024.pdf",
    says: "Life-cycle carbon is about 70% lower than fossil diesel, mainly because of the waste feedstocks. Tailpipe CO2 is only slightly lower.",
    doesNotSay: "The saving is not a fixed number. It depends on what the fuel was made from.",
    usedFor: "Certified HVO counts as 0.25 of diesel in the game, between this figure and the handbook's upper figure."
  },
  spa: {
    title: "Close Up: Carbon Emissions of Film and Television Production",
    by: "Sustainable Production Alliance (2021)",
    url: "https://greenproductionguide.com/wp-content/uploads/2021/04/SPA-Carbon-Emissions-Report.pdf",
    says: "Fuel, mainly for production vehicles and generators, made up 47% to 56% of average feature film emissions, depending on the size of the film.",
    doesNotSay: "These are averages from member companies' own productions. The averages leave out materials such as paper and plastic.",
    usedFor: "The game gives boats and generators a large share of the day's carbon."
  },
  bfi: {
    title: "A Screen New Deal: news page for the report",
    by: "BFI, with Arup and albert (2020)",
    url: "https://www.bfi.org.uk/news/screen-new-deal-sustainability-report",
    says: "A film with a budget of $70 million or more produces 2,840 tonnes of CO2e on average.",
    doesNotSay: "It gives no figure for a small unit's single day.",
    usedFor: "Background for the debrief. No number in the game comes from it."
  },
  doeLighting: {
    title: "Guide to Energy-Efficient Lighting",
    by: "US Department of Energy",
    url: "https://www.energy.gov/sites/prod/files/guide_to_energy_efficient_lighting.pdf",
    says: "LEDs use at least 75% less energy than incandescent bulbs.",
    doesNotSay: "The comparison is between household bulbs. Film lamps vary, and matching a tungsten look can take more light.",
    usedFor: "The LED panels draw 5 kW where the tungsten heads draw 20 kW."
  },
  diets: {
    title: "Vegans, vegetarians, fish-eaters and meat-eaters in the UK show discrepant environmental impacts",
    by: "Scarborough and others (2023), Nature Food 4, 565 to 574",
    url: "https://doi.org/10.1038/s43016-023-00795-w",
    openedAt: "Full text read through the PubMed Central open-access service (PMC10365988)",
    says: "Median diet emissions per person per day were 10.24 kg CO2e for high meat-eaters, 7.04 for medium meat-eaters, 4.74 for fish-eaters and 2.47 for vegans.",
    doesNotSay: "These are whole-day diets of UK adults, and the eating data were collected in the 1990s. They are not measurements of catering on a set.",
    usedFor: "Carbon for each person fed for the day: 10.2, 7.0, 4.7 and 2.5 points."
  },
  terns: {
    title: "Evaluating response distances to develop buffer zones for staging terns",
    by: "Althouse and others, Journal of Wildlife Management. Abstract read in the US Geological Survey Publications Warehouse",
    url: "https://pubs.usgs.gov/publication/70201720",
    says: "At Cape Cod, terns became much more likely to take flight as walkers came closer than 100 metres, and the authors recommend a 100 metre buffer there.",
    doesNotSay: "It studied flocks gathering before migration at one site. Nesting birds and other species need their own local advice.",
    usedFor: "The idea of a marked distance around the nesting shore. The size of the marked zone on the map is invented."
  },
  aiEnergy: {
    title: "Power Hungry Processing: Watts Driving the Cost of AI Deployment?",
    by: "Luccioni, Jernite and Strubell (2024), arXiv 2311.16863",
    url: "https://arxiv.org/abs/2311.16863",
    says: "Across the models tested, generating 1,000 images used 2.9 kWh on average, and image generation used over 60 times more energy than text generation.",
    doesNotSay: "It covers the use of open models in 2023. It leaves out building the hardware, and it gives no figure for moving pictures.",
    usedFor: "Generating pictures costs more than sorting or forecasting. The points themselves are illustrative and set high on purpose, because suppliers publish little."
  }
};

// ------------------------------------------------------------------ crew (all invented)
export const crew = {
  ilinca:   { name: "Ilie Dobre", role: "Marine coordinator", area: "transport", manner: "Brisk and dry. Always has one eye on the tide." },
  kwabena:  { name: "Kwabena Ofosu-Lartey", role: "Generator operator", area: "power", manner: "Patient. Likes it when someone reads the meter first." },
  maren:    { name: "Mattis Tveitdal", role: "Gaffer", area: "lighting", manner: "Talks about light with his hands. Fond of old lamps." },
  jisoo:    { name: "Jisoo Namgung", role: "First assistant camera", area: "camera", manner: "Precise and quiet, protective of the kit." },
  dilnoza:  { name: "Dilnoza Rahimqul", role: "Construction manager", area: "set", manner: "Cheerful, tired knees, hates waste and hates rushing." },
  tevita:   { name: "Tevita Fonuamana", role: "Unit cook", area: "catering", manner: "Warm and loud. Knows what everyone eats." },
  eluned:   { name: "Eluned Prothero-Shah", role: "First assistant director", area: "weather", manner: "Runs the clock. Fair, but never slow." },
  nayeli:   { name: "Nayeli Xicale", role: "Data wrangler", area: "data", manner: "Calm. Labels everything twice." },
  oisin:    { name: "Oonagh Adeyinka-Roe", role: "Director", area: "set", manner: "Knows what the scene is about and will trade for it." },
  rukhsana: { name: "Rukhsana Mirzoeva", role: "Production manager", area: "transport", manner: "On the radio from the mainland. Asks what things cost." },
  anahera:  { name: "Anahera Tipoki", role: "Island ecologist", area: "weather", manner: "Friendly, and firm about the dunes." },
  sabela:   { name: "Sabela Outeiro", role: "Island grower", area: "catering", manner: "Sells what was picked this morning." },
  baptiste: { name: "Baptiste Kervadou", role: "Fishing co-op, harbour hut", area: "transport", manner: "Has read this sky for forty years." }
};

// ------------------------------------------------------------------ the day
export const day = {
  start: 360, end: 1140, sunrise: 372, sunset: 1158, // minutes since midnight
  unit: 42,            // people to move and feed
  pot: 6500,           // pounds for the choices in this game
  overspend: "Allowed. Rukhsana signs it off from tomorrow's money and the debrief shows it. The day never stops for lack of cash.",
  story: "Scene 12 of a small drama. Two sisters meet at the family villa on the day it is sold. The boat home leaves at 19:00.",
  scenes: [
    { id: "12A", title: "The kitchen", place: "Villa, interior", planned: 960, minutes: 75, light: "Soft daylight through the shutters, or lamps that look like it.", covers: "Under a roof, so rain does not matter." },
    { id: "12B", title: "The terrace", place: "Villa, exterior", planned: 840, minutes: 75, light: "High sun, then cloud.", covers: "Open to the weather. This is the scene the squall threatens." },
    { id: "12C", title: "Last light", place: "Villa terrace, exterior", planned: 1070, minutes: 40, light: "Low sun from the west, 17:50 to 18:30. It cannot move.", covers: "The shot the director cares about most." }
  ],
  timeline: [
    { at: 360, what: "Unit call. First light, flat calm.", who: "eluned", say: "Morning. We have one scene and one evening to get it in." },
    { at: 480, what: "Building, rigging and packing begin." },
    { at: 720, what: "Lunch crates must be with the kitchen by now.", who: "tevita", say: "If the crates aren't here by twelve, it's biscuits." },
    { at: 780, what: "Lunch, 45 minutes." },
    { at: 825, what: "Last chance to move the scene cards.", who: "eluned", say: "I'm locking the running order. Tell me now." },
    { at: 850, what: "Wind picks up. Last chance to protect the camera." },
    { at: 860, what: "The squall lands." },
    { at: 910, what: "The squall passes. Wet ground, clear air." },
    { at: 1000, what: "First card check in the tech cabin." },
    { at: 1070, what: "Last light begins.", who: "oisin", say: "This is the one. Quiet, please, and thank you." },
    { at: 1110, what: "Strike and pack." },
    { at: 1140, what: "The last boat leaves. Debrief." }
  ],
  weather: [
    { from: 360, to: 660, state: { wind: 3, cloud: 0.15, rain: 0 }, says: "Calm and clear" },
    { from: 660, to: 840, state: { wind: 7, cloud: 0.45, rain: 0 }, says: "Breeze from the south-west, cloud building" },
    { from: 840, to: 860, state: { wind: 12, cloud: 0.85, rain: 0.1 }, says: "Gusts, first drops" },
    { from: 860, to: 910, state: { wind: 17, cloud: 1, rain: 1 }, says: "Squall" },
    { from: 910, to: 1020, state: { wind: 8, cloud: 0.5, rain: 0 }, says: "Clearing" },
    { from: 1020, to: 1140, state: { wind: 4, cloud: 0.2, rain: 0 }, says: "Clear evening, low sun" }
  ], // wind in metres a second, cloud and rain from 0 to 1
  clock: {
    walking: { core: 14, all: 4 }, // game minutes for each real minute of free movement: the 12 core tasks in half an hour, or all 24 in about an hour
    says: "The clock also jumps by a method's minutes when the task is finished. If the student is in the middle of a task at a fixed time, hold the clock until they finish. A task still untouched at its `by` time is done by the crew in the usual way. If the student has done everything, let them ring the bell at the set to move on. This clock is for display. The time that decides the shot list is resolve().totals.minutes."
  },
  time: {
    total: 780, shooting: 190, lunch: 45,
    // The day always finishes. Minutes used on the work decide how much of the shot list is filmed.
    coverage: [
      { id: "full", upTo: 385, quality: 0, label: "The whole shot list", say: "Every shot on the list. I'm not used to this." },
      { id: "most", upTo: 470, quality: -5, label: "Most of the shot list", say: "We dropped two close-ups. The scene still plays." },
      { id: "core", upTo: 615, quality: -12, label: "The scene in five shots", say: "Five shots, and it cuts together. I wanted nine." }
    ]
  },
  power: {
    says: "Sums the student can check by hand: add up what is switched on at the busiest moment and compare it with what the supply can give.",
    base: { kW: 5, hours: 13, what: "Camp, radios, pumps and the production office" },
    dieselPoints: 2.7,            // sourced: epaDiesel
    fuel: { diesel: 1, "hvo-certified": 0.25, "hvo-no-paper": 0.7, "diesel-slow": 1 }, // 0.25 sourced ratio, 0.7 illustrative
    greenDrums: 120,              // litres of HVO on the jetty today, illustrative. After that the day runs on diesel.
    litresPerKWh: 0.27,           // at full load, illustrative
    idleShare: 0.12,              // sourced: generatorModel
    batteryLoss: 0.1,             // lost on the way in and out of the battery, illustrative
    mainsPoints: 0.2,             // points for each kWh the trailer was charged with on the mainland, illustrative
    trip: 0.85,                   // breakers go above this share of capacity
    supply: {
      "two-diesels":     { rated: 200, sets: "two 100 kW sets", capacity: 200, battery: 0, solar: 0 },
      "one-small-set":   { rated: 32, sets: "one 32 kW set", capacity: 32, battery: 0, solar: 0 },
      "battery-hybrid":  { rated: 30, sets: "one 30 kW set behind a 60 kWh battery trailer", capacity: 60, battery: 60, solar: 0 },
      "solar-battery":   { rated: 20, sets: "panels, a 60 kWh battery trailer and a 20 kW backup set", capacity: 30, battery: 60, solar: 30 }
    }                             // battery and solar in kWh for the day. Sizes are illustrative.
  },
  boats: {
    shuttle: { litres: 25, seats: 24, kg: 1000 }, // litres for one round trip, illustrative
    fast: { litres: 30, seats: 14 },
    baseKg: 700, // sound, costume, make-up and grip kit that travels whatever the student does
    slow: 0.75,  // share of fuel used when the shuttle runs slowly
    says: "Freight today is everything carried out plus everything carried home, at 1,000 kg a run."
  }
};

// ------------------------------------------------------------------ the areas
// Task fields: id, title, core (part of the 30-minute route), by (latest time), where, act (what the hands do),
// steps, objects, meter (what moves in the world), values (what to send with the action), usual (the crew's habit),
// before / during (spoken by the crew member), ask (question for the notebook), methods.
// Method fields: id, name, how (what the student does), done {act, object} (the moment that settles it),
// effects, adds (numbers resolve() needs), basis, src, after (spoken line), note (notebook), ai and aiNote where a tool is used.
export const areas = [
{
  id: "transport", name: "Jetty", crew: "ilinca",
  need: "Ilie has 42 people on the far quay, fuel drums on the planks and a pile of kit that has to reach the stores.",
  hello: "Mind the rope. Everything we do today comes over this jetty twice.",
  tasks: [
  {
    id: "transport-crossing", title: "Bring the unit across", core: true, by: 480, where: "Jetty head",
    act: ["carry", "switch", "ask"],
    steps: ["Look at the boats tied up along the jetty", "Get the crossing ready the way you want it", "Send the boats"],
    objects: ["fast-boat-line", "shuttle-boat", "life-jacket-rack", "sailing-board", "link-aerial", "coop-hut"],
    meter: "Fuel gauge on the jetty post, with one notch for each crossing", values: ["crossings", "people"], usual: "fast-boats",
    before: "Forty-two on the far quay and they all want to be first. How are we doing this?",
    during: "Tide's with us for another hour.",
    ask: "How did everyone get to your last shoot, and who could have shared?",
    methods: [
      { id: "fast-boats", name: "Three fast boats, one for each group", how: "Untie all three fast boats and wave them off, so each department has its own.",
        done: { act: "cast off", object: "fast-boat-line" }, effects: e(0, 1100, 10, 0, 0, 4, -6, 1), adds: { crossings: 6, boat: "fast", people: 42 },
        after: "They're quick, I'll give them that. Half those seats went over empty.",
        note: "Three boats made the crossing twice, morning and evening. Each one burned much the same fuel whether it was full or not." },
      { id: "shuttle-two-sailings", name: "One shared boat, two sailings", how: "Carry the life jackets onto the shuttle and chalk two sailing times on the board.",
        done: { act: "chalk", object: "sailing-board" }, effects: e(0, 700, 20, 0, 0, -3, -1, 0), adds: { crossings: 4, boat: "shuttle", people: 42 },
        after: "Chalked up, so nobody can argue. The early lot won't thank you for six o'clock.",
        note: "Sharing one boat cut the fuel. Half the crew had to start earlier." },
      { id: "small-unit", name: "Fewer people on the island", how: "Bolt the link aerial to the jetty shed, then radio the office team to work from the mainland.",
        done: { act: "connect", object: "link-aerial" }, effects: e(0, 350, 15, 0.3, -5, -5, 1, 1), adds: { crossings: 2, boat: "shuttle", people: 24, hours: 10 },
        after: "One boat, all aboard. I hope they don't need more hands out there.",
        note: "One sailing each way was enough. The people who stayed behind followed on a screen, and those who came had more to carry." },
      { id: "island-crew", name: "Hire people who live here", how: "Walk to the co-op hut, ask Baptiste who is free today and hand out day contracts.",
        done: { act: "ask", object: "coop-hut" }, effects: e(0, 1250, 25, 0, 0, 5, 3, 1), adds: { crossings: 2, boat: "shuttle", people: 42 },
        after: "Eighteen from the island. They already know where not to walk.",
        note: "Hiring on the island removed a sailing and paid local wages. It cost more this week, and people needed time to learn the set." }
    ]
  },
  {
    id: "transport-fuel", title: "Choose the drums", core: false, by: 540, where: "Fuel cage on the jetty",
    act: ["measure", "carry", "connect"],
    steps: ["Roll a drum out of the cage", "Look at the tag, if you want to", "Fill the boat and send the rest up to the compound"],
    objects: ["drum-diesel", "drum-hvo", "drum-certificate", "hand-pump", "throttle-stop"],
    meter: "Needle on the hand pump", values: ["readCertificate"], usual: "diesel",
    before: "These drums feed the boat and Kwabena's generators. There's only 120 litres of the green.",
    during: "Keep the nozzle over the tray.",
    ask: "Do you know what fuel your last hired vehicle or generator ran on? Who could tell you?",
    methods: [
      { id: "diesel", name: "Ordinary diesel", how: "Roll out a red drum and pump it straight in.",
        done: { act: "pump", object: "drum-diesel" }, effects: e(0, 260, 3, 0, 0, -1, -2, 0), basis: "sourced ratio", src: ["epaDiesel"],
        after: "Nobody ever got sacked for diesel.",
        note: "Diesel is easy to get and every engine here takes it. Each litre counts as 2.7 points." },
      { id: "hvo-certified", name: "HVO with its certificate read", how: "Turn the green drum round, read the batch certificate, then pump it in.",
        done: { act: "read then pump", object: "drum-certificate" }, effects: e(0, 420, 10, 0, 0, 0, -1, 0), basis: "sourced ratio", src: ["handbook", "gpgFuel"],
        after: "Waste cooking oil, and there's a batch number to prove it. Good.",
        note: "HVO is a diesel made from oils and fats. The certificate showed waste oil and no virgin palm oil, so the game counts it at a quarter of diesel. It still makes exhaust, and there were only 120 litres. Anything the day burned beyond that was diesel." },
      { id: "hvo-no-paper", name: "HVO without checking", how: "Pump the green drum in without turning it round.",
        done: { act: "pump", object: "drum-hvo" }, effects: e(0, 340, 3, 0, 0, 0, -1, 2),
        after: "It says green on the drum. That's all I can tell you.",
        note: "Without a certificate nobody can say what the fuel was made from. The game gives it a small saving because the real one is unknown." },
      { id: "diesel-slow", name: "Diesel, and a slower boat", how: "Pump in diesel, then set the wooden stop behind the throttle so the boat can't be rushed.",
        done: { act: "set", object: "throttle-stop" }, effects: e(0, 215, 15, 0, 0, -2, 0, 0), basis: "sourced ratio", src: ["epaDiesel"],
        after: "Eight knots all day. I might actually drink my tea.",
        note: "Running slower used less fuel for each crossing and made less wash along the shore. Everyone waited longer. The size of the saving is illustrative." }
    ]
  },
  {
    id: "transport-haul", title: "Get the kit off the jetty", core: true, by: 600, where: "Jetty to the lighting store, by buggy",
    act: ["load", "drive", "carry"],
    steps: ["Load cases from the planks", "Take them to the store", "Unload without blocking the path"],
    objects: ["buggy", "buggy-trailer", "ratchet-strap", "handcart", "kit-cases", "dune-rope"],
    meter: "Springs on the trailer and the charge bar in the buggy", values: ["loads", "metresOnDunes"], usual: "track-many-loads",
    before: "All this has to be up at the store before the lamps can go in.",
    during: "The track bends round the dunes for a reason.",
    ask: "Which ground did your last unit cross without asking anyone about it?",
    methods: [
      { id: "track-one-load", name: "One strapped load by the track", how: "Stack the trailer, pull the strap tight and drive once round the marked track.",
        done: { act: "drive", object: "buggy-trailer" }, effects: e(0, 0, 15, 0.4, 0, -2, 0, 1), adds: { hours: 1 },
        after: "One run, and nothing fell off. Take it easy on that last bend.",
        note: "One full load saved time and battery. It was heavy to stack, so two people should lift it." },
      { id: "track-many-loads", name: "Several light loads by the track", how: "Put a few cases on at a time and drive round until the planks are clear.",
        done: { act: "drive", object: "buggy" }, effects: e(0, 0, 25, 0.8, 0, 2, -1, 0), adds: { hours: 2 },
        after: "Slow, but nobody hurt their back.",
        note: "Light loads were kinder to the crew. They took more trips and more of the morning." },
      { id: "dune-shortcut", name: "Straight across the dunes", how: "Drive through the rope and over the sand.",
        done: { act: "drive", object: "dune-rope" }, effects: e(0, 0, 5, 0.3, 0, 0, -25, 2), adds: { hours: 1 }, src: ["terns"],
        after: "That was quick. Anahera is walking this way and she isn't smiling.",
        note: "The shortcut saved ten minutes. The tyres crossed ground where birds nest, and that damage does not show on a carbon count." },
      { id: "handcarts", name: "Handcarts on the footpath", how: "Load two handcarts and push them up with whoever is free.",
        done: { act: "push", object: "handcart" }, effects: e(0, 0, 30, 0, 0, -6, 0, 0),
        after: "No battery used. My arms disagree.",
        note: "Handcarts needed no charging and stayed on the footpath. They were slow and hard on people." }
    ]
  }]
},
{
  id: "power", name: "Power compound", crew: "kwabena",
  need: "Kwabena has two big diesel sets running and a load that nobody has added up. A battery trailer and a small set are parked beside them.",
  hello: "Hear that? Two hundred kilowatts running, and somebody is making toast.",
  tasks: [
  {
    id: "power-read", title: "Find out what is plugged in", core: false, by: 720, where: "Distribution board",
    act: ["measure", "ask"],
    steps: ["Walk along the cables", "Find out how much each one draws", "Chalk the total on the board"],
    objects: ["clamp-meter", "distro-board", "radio", "cable-runs", "rating-plates"],
    meter: "Clamp meter in kW, and the chalk total", values: ["readings", "totalKW"], usual: "ask-departments",
    before: "Before you unplug anything, tell me what we're feeding.",
    during: "Clip it round one cable at a time.",
    ask: "If someone asked how much power your last shoot used, how would you find out?",
    methods: [
      { id: "clip-every-cable", name: "Clip the meter round every cable", how: "Take the clamp meter off its hook and read each cable in turn.",
        done: { act: "measure", object: "clamp-meter" }, effects: e(0, 0, 18, 0, 0, 0, 0, 0),
        after: "So that's the real number. I had us at twice that.",
        note: "Measured loads are usually smaller than the labels suggest. With a real figure, nobody needed a spare set running just in case." },
      { id: "ask-departments", name: "Radio each department", how: "Pick up the radio and ask each head of department what they have switched on.",
        done: { act: "ask", object: "radio" }, effects: e(0, 0, 8, 0, 0, 2, 0, 1),
        after: "Most of them knew. The kitchen forgot the freezer.",
        note: "Asking was quick, and it got people talking about power. The total was close, with one gap." },
      { id: "trust-labels", name: "Add up the labels", how: "Read the rating plates on the kit and chalk up the sum.",
        done: { act: "read", object: "rating-plates" }, effects: e(0, 0, 3, 0, 0, 0, 0, 2),
        after: "That's the most it could ever pull. I'll keep a second set warm, then.",
        note: "Rating plates show the most a machine can draw. Planning from them often leads to a bigger supply than the day needs." }
    ]
  },
  {
    id: "power-source", title: "Plug in the supply", core: true, by: 780, where: "Compound, beside the sets",
    act: ["carry", "connect", "switch"],
    steps: ["Read the load on the board", "Carry the main cable to the supply you want", "Lock the plug and throw the switch"],
    objects: ["main-cable", "diesel-set-a", "diesel-set-b", "small-set", "battery-trailer", "solar-panels", "changeover-switch"],
    meter: "Load bar against capacity, and the fuel sight glass", values: ["loadKW", "capacityKW"], usual: "two-diesels",
    before: "The main cable reaches any of these. Your call.",
    during: "Push until it clicks, then turn the collar.",
    ask: "What was the biggest load on your last shoot, and for how many minutes was it really on?",
    methods: [
      { id: "two-diesels", name: "Stay on the two big sets", how: "Leave the main cable where it is and check the oil.",
        done: { act: "check", object: "diesel-set-a" }, effects: e(0, 600, 3, 0, 0, -6, -8, 0), basis: "sourced ratio", src: ["epaDiesel", "generatorModel", "handbook"],
        after: "Plenty in hand. We'll be breathing it all day, mind.",
        note: "Two big sets could carry anything the unit plugged in. Most of the day they ran lightly loaded, and a set burns fuel even with nothing connected." },
      { id: "one-small-set", name: "Swap to one small set", how: "Shut both big sets down, move the cable to the small one and pull it into life.",
        done: { act: "connect", object: "small-set" }, effects: e(0, 380, 12, 0, 0, -3, -4, 1), basis: "sourced ratio", src: ["epaDiesel", "generatorModel", "handbook"],
        after: "Better matched. Tell Mattis not to surprise me.",
        note: "A smaller set works closer to its best load, so it wastes less. It has little room for a big lamp nobody mentioned." },
      { id: "battery-hybrid", name: "Battery trailer with a small set behind it", how: "Drag the main cable to the battery trailer, then link the small set to charge it.",
        done: { act: "connect", object: "battery-trailer" }, effects: e(0, 950, 18, 0, 0, 2, -1, 1), basis: "sourced ratio", src: ["handbook", "generatorModel"],
        after: "Listen. Nothing. The set only wakes up when the battery needs it.",
        note: "The battery carried the peaks and the quiet hours, and the set ran in short bursts at a good load. The trailer costs more to hire." },
      { id: "solar-battery", name: "Solar panels and the battery trailer", how: "Unfold the panels on the hard standing, wire them to the trailer and leave the smallest set as backup.",
        done: { act: "connect", object: "solar-panels" }, effects: e(0, 1050, 33, 0, 0, 4, -3, 2), basis: "sourced ratio", src: ["handbook"],
        after: "Lovely while the sun's out. I'm keeping the backup fuelled.",
        note: "Panels suit small, steady loads. They took time and ground to lay out, and the afternoon cloud cut what they gave." }
    ]
  },
  {
    id: "power-running", title: "Decide when the engine runs", core: false, by: 840, where: "Generator control panel",
    act: ["switch", "connect", "ask"],
    steps: ["Look at the hour counter", "Set how the engine will run through the day", "Tell the unit on the radio"],
    objects: ["ignition-key", "auto-start-box", "hour-counter", "radio"],
    meter: "Hour counter, and the exhaust", values: ["hours"], usual: "leave-running",
    before: "They leave it running all day because nobody wants to be the one who switched it off.",
    during: "Warn sound before you touch that key.",
    ask: "What stays switched on through lunch where you work, and who would mind if it didn't?",
    methods: [
      { id: "leave-running", name: "Leave it running", how: "Close the panel door and walk away.",
        done: { act: "close", object: "ignition-key" }, effects: e(0, 0, 0, 0, 0, -2, -3, 0), adds: { hours: 13 }, basis: "sourced ratio", src: ["generatorModel"],
        after: "Fine. It'll be here, humming.",
        note: "Leaving the engine on meant no one had to wait for power. In the game an idling set burns 12% of its full-load fuel, a figure borrowed from tests on one large set." },
      { id: "key-off-breaks", name: "Turn it off at breaks", how: "Take the key, and switch the engine off at lunch and between set-ups.",
        done: { act: "switch off", object: "ignition-key" }, effects: e(0, 0, 12, 0, 0, 2, 1, 1), adds: { hours: 9 }, basis: "sourced ratio", src: ["generatorModel"],
        after: "Lunch without the noise. I'm looking forward to that already.",
        note: "Switching off at breaks saved fuel and gave the crew some quiet. Somebody had to remember to do it." },
      { id: "auto-start", name: "Fit the automatic starter", how: "Wire the control box to the panel, so an engine starts only when the load asks for it.",
        done: { act: "connect", object: "auto-start-box" }, effects: e(0, 180, 15, 0, 0, 1, 1, 1), adds: { hours: "demand" },
        after: "It thinks for itself now. I'll still be watching it.",
        note: "The control box started an engine only when the load asked for it. It does most beside a battery, which covers the quiet minutes. Fitting it took time that a one-day shoot may not have." }
    ]
  }]
},
{
  id: "lighting", name: "Lighting store and set", crew: "maren",
  need: "Mattis has to light the villa kitchen in the afternoon and the terrace at last light, from one store and whatever power the compound can give.",
  hello: "Tell me what the light should feel like. Then we'll talk about lamps.",
  tasks: [
  {
    id: "lighting-key", title: "Light the kitchen", core: true, by: 840, where: "Lighting store, then the villa kitchen",
    act: ["carry", "connect", "switch"],
    steps: ["Take something from the store to the kitchen", "Place it and look at the stand-in's face", "Watch the load meter by the door"],
    objects: ["tungsten-head", "led-panel", "reflector-board", "shutters", "window-lamp", "stand", "load-meter", "stand-in"],
    meter: "Load meter by the door in kW, and the light on the stand-in's face", values: ["kW", "faceLight"], usual: "warm-mix",
    before: "Two sisters, one kitchen, soft light from the left. What are you carrying in?",
    during: "Look at the shadow under the chin.",
    ask: "Think of a scene you lit. What would you have lost if you had used half the lamps?",
    methods: [
      { id: "tungsten-heads", name: "Big tungsten heads", how: "Roll four tungsten heads out of the store and switch them on through the window.",
        done: { act: "switch on", object: "tungsten-head" }, effects: e(0, 150, 18, 20, 8, -5, 0, 1), adds: { kg: 360, hours: 5 }, basis: "sourced ratio", src: ["doeLighting"],
        after: "Gorgeous on skin. It's also thirty degrees in here.",
        note: "Tungsten gives a warm, even colour that many gaffers trust. The lamps also turned most of their power into heat, in a small room." },
      { id: "led-panels", name: "LED panels", how: "Hang LED panels on the stands and turn the dial until the face looks right.",
        done: { act: "dim", object: "led-panel" }, effects: e(0, 380, 15, 5, 5, 2, 0, 0), adds: { kg: 140, hours: 5 }, basis: "sourced ratio", src: ["doeLighting"],
        after: "Cool to the touch, and I can change the colour from here.",
        note: "The panels drew a quarter of the tungsten load for this set-up. That ratio comes from household bulbs, so check your own lamps' labels." },
      { id: "daylight-and-boards", name: "Shutters and reflector boards", how: "Open the shutters, carry a reflector in and move it until the sun fills the actor's face.",
        done: { act: "aim", object: "reflector-board" }, effects: e(0, 60, 30, 0, 6, 0, 0, 3), adds: { kg: 40, hours: 5 },
        after: "There. That's free, for as long as the sun stays put.",
        note: "Daylight through the shutters needed no power. It also moved, so the scene had to be shot while the sun was on that wall." },
      { id: "warm-mix", name: "One warm lamp with LED fill", how: "Put one warm lamp outside the window and two LED panels inside.",
        done: { act: "switch on", object: "window-lamp" }, effects: e(0, 300, 24, 8, 9, 0, 0, 0), adds: { kg: 220, hours: 5 },
        after: "One real lamp, and the panels do the donkey work. I like that.",
        note: "Mixing the two kept a warm source where the camera would see it and cut the load elsewhere. Matching the colours took longer." }
    ]
  },
  {
    id: "lighting-terrace", title: "Get ready for last light", core: true, by: 1060, where: "Villa terrace",
    act: ["measure", "carry", "connect"],
    steps: ["Find where the sun will be at 17:50", "Place what you need for the actor's face", "Check what the light spills onto"],
    objects: ["daylight-lamp", "reflector-board", "sun-compass", "ground-pegs", "led-panel", "white-sheet", "nesting-shore-marker"],
    meter: "Sun path on the compass, and the glow on the shore", values: ["kW", "spillOnShore"], usual: "led-and-sheet",
    before: "Low sun, west side, forty minutes at most. Then it's gone.",
    during: "Which way is that beam pointing? The birds are over there.",
    ask: "When did you last plan a shot around where the sun would be?",
    methods: [
      { id: "big-daylight-lamp", name: "A big daylight lamp", how: "Roll the big lamp to the terrace wall, run its cable and aim it past the actors.",
        done: { act: "switch on", object: "daylight-lamp" }, effects: e(0, 450, 21, 12, 7, -1, -10, 0), adds: { kg: 260, hours: 2 }, src: ["handbook"],
        after: "That gives us an hour of sunset. It gives the beach one too.",
        note: "The lamp made the light dependable. Its beam reached the nesting shore, where bright light at dusk disturbs wildlife." },
      { id: "walk-the-reflector", name: "Hand-held reflectors", how: "Stand by the camera with a reflector and follow the actor as she walks.",
        done: { act: "aim", object: "reflector-board" }, effects: e(0, 40, 15, 0, 5, -2, 0, 1), adds: { kg: 30 },
        after: "Nice and steady. Swap arms before the next one.",
        note: "A reflector bent the real sun onto the actor's face. Someone had to hold it still, in the wind, for every take." },
      { id: "peg-the-sun", name: "Peg out the sun's path", how: "Turn the compass, push pegs into the ground where the actors must stand and wait for the light.",
        done: { act: "mark", object: "ground-pegs" }, effects: e(0, 0, 27, 0, 9, 0, 0, 3), adds: { kg: 5 },
        after: "If we're ready at ten to six, it'll be the best thing we shoot.",
        note: "Planning around the sun gave the strongest picture and used no power. It only worked if the rest of the day ran to time." },
      { id: "led-and-sheet", name: "LED panel through a white sheet", how: "Hang the sheet, put a panel behind it and set it to a warm colour.",
        done: { act: "dim", object: "white-sheet" }, effects: e(0, 200, 18, 1.2, 5, 0, -2, 0), adds: { kg: 90, hours: 2 }, src: ["handbook"],
        after: "Safe and soft. It won't win prizes, but it'll match.",
        note: "A small warm source close to the actor filled the shadows. Very little of it reached the shore." }
    ]
  },
  {
    id: "lighting-standby", title: "Lamps between takes", core: false, by: 960, where: "Kitchen door",
    act: ["switch", "connect"],
    steps: ["Listen for 'cut'", "Decide what happens to the lamps", "Watch the meter"],
    objects: ["lamp-switches", "dimmer-desk", "load-meter"],
    meter: "Load meter between takes", values: ["minutesOff"], usual: "leave-on",
    before: "We roll for about a third of the time. The rest is chat.",
    during: "And cut. Your move.",
    ask: "How long were your lamps on last time, compared with the minutes you filmed?",
    methods: [
      { id: "leave-on", name: "Leave them burning", how: "Stay by the monitor and leave the switches alone.",
        done: { act: "wait", object: "lamp-switches" }, effects: e(0, 0, 0, 0, 0, -2, 0, 0), adds: { share: 1 },
        after: "Ready whenever they are. Warm in here, isn't it.",
        note: "Lamps left on were ready for the next take. They kept drawing power through every reset." },
      { id: "switch-each-off", name: "Switch off at every cut", how: "Go round the lamps after each cut and flick them off, then on again.",
        done: { act: "switch off", object: "lamp-switches" }, effects: e(0, 0, 10, 0, 0, -1, 0, 1), adds: { share: 0.55 },
        after: "You're getting your steps in.",
        note: "Switching off by hand cut the lamp hours. It added a little time to each reset." },
      { id: "one-dimmer", name: "Run them all to one desk", how: "Run the lamp cables to the dimmer desk and pull one fader at each cut.",
        done: { act: "connect", object: "dimmer-desk" }, effects: e(0, 90, 12, 0, 1, 1, 0, 0), adds: { share: 0.65 },
        after: "One finger. Why don't we always do this?",
        note: "One desk made it easy to bring everything down between takes. Cabling it took a while at the start." }
    ]
  }]
},
{
  id: "camera", name: "Camera tent", crew: "jisoo",
  need: "Jisoo has shelves of bodies and lenses. Every case that gets opened has to be carried up, powered, copied and taken home tonight.",
  hello: "Clean hands, please. What does the scene need?",
  tasks: [
  {
    id: "camera-package", title: "Pack the camera cases", core: true, by: 780, where: "Camera tent shelves",
    act: ["carry", "load", "ask", "measure"],
    steps: ["Read the shot list if you want it", "Take bodies and lenses off the shelf", "Set them in the cases and look at the boat gauge"],
    objects: ["camera-body", "prime-lens-set", "zoom-lens", "flight-case", "shot-list", "boat-gauge"],
    meter: "Boat gauge in the tent, showing tonight's load in kg", values: ["bodies", "lenses", "kg"], usual: "two-bodies",
    before: "Whatever you open goes back on tonight's boat. So, what are we opening?",
    during: "Lens caps on. Always.",
    ask: "What did you carry to your last shoot and never take out of the bag?",
    methods: [
      { id: "everything", name: "Everything on the shelf", how: "Clear the shelf into the cases: three bodies and every lens.",
        done: { act: "load", object: "flight-case" }, effects: e(0, 1400, 6, 0, 7, -5, 0, 0), adds: { kg: 420, tb: 6 },
        after: "We're covered for anything. Someone else is carrying it, though.",
        note: "A full package meant no shot was out of reach. It was the heaviest to carry home and filled the most cards." },
      { id: "to-the-shot-list", name: "Pack to the shot list", how: "Take the shot list off the pole, go through it with Oonagh on the radio and pack what it names.",
        done: { act: "ask", object: "shot-list" }, effects: e(0, 650, 24, 0, 5, 0, 0, 1), adds: { kg: 150, tb: 2.5 },
        after: "Nine shots, one body, four lenses. I can live with that.",
        note: "Working from the shot list took a conversation with the director. After that, most of the shelf stayed shut." },
      { id: "two-bodies", name: "Two bodies and a set of primes", how: "Pack a main body, a spare and one full set of prime lenses.",
        done: { act: "load", object: "prime-lens-set" }, effects: e(0, 800, 12, 0, 5, -1, 0, 0), adds: { kg: 230, tb: 4 },
        after: "One to use, one in case. That's how I was taught.",
        note: "A second body is insurance against a breakdown and lets you run two angles. It also doubles a lot of the weight." },
      { id: "one-body-one-zoom", name: "One body, one zoom", how: "Put a single body and the zoom lens in one case and close the lid.",
        done: { act: "load", object: "zoom-lens" }, effects: e(0, 350, 9, 0, -2, 3, 0, 2), adds: { kg: 90, tb: 2 },
        after: "I can carry this myself. If it breaks, we all go home.",
        note: "One case moved fast and left the crew fresher. There was no spare, and the zoom needed more light than the primes." }
    ]
  },
  {
    id: "camera-move", title: "Make the terrace shot move", core: false, by: 1050, where: "Villa terrace",
    act: ["carry", "connect", "load"],
    steps: ["Walk the move with the director", "Bring what the move needs", "Try it once with the stand-in"],
    objects: ["track-sections", "dolly", "stabiliser", "short-slider", "drone-case", "stand-in"],
    meter: "Monitor view of the move", values: ["kg", "takes"], usual: "track-and-dolly",
    before: "Oonagh wants to travel with the actor along the wall. How do we travel?",
    during: "Once more, slower at the end.",
    ask: "Which moving shot of yours needed the kit, and which only needed a steadier walk?",
    methods: [
      { id: "track-and-dolly", name: "Track and dolly", how: "Lay the track sections along the terrace, level them and push the dolly.",
        done: { act: "push", object: "dolly" }, effects: e(0, 200, 36, 0, 8, -4, -3, 0), adds: { kg: 320 },
        after: "Like floating. Now we get to carry it all back.",
        note: "Track gave the smoothest move and could be repeated exactly. It was heavy and slow to lay, and it marked the ground." },
      { id: "walk-with-stabiliser", name: "Walk it with a stabiliser", how: "Clip the camera into the stabiliser and walk backwards in front of the actor.",
        done: { act: "walk", object: "stabiliser" }, effects: e(0, 180, 12, 0, 5, -2, 0, 1), adds: { kg: 25 },
        after: "Good. A bit of life in it, too.",
        note: "A stabiliser weighed little and set up fast. The operator needed a clear path and a rest between takes." },
      { id: "short-slider", name: "A short slider", how: "Set the slider on two stands and ease the camera a metre along it.",
        done: { act: "slide", object: "short-slider" }, effects: e(0, 60, 9, 0, 2, 0, 0, 0), adds: { kg: 20 },
        after: "One metre. Sometimes that's plenty.",
        note: "A small move changed the shot into something quieter. It asked the director to rethink the idea." },
      { id: "drone", name: "Fly a drone", how: "Open the drone case on the wall and fly it along the terrace.",
        done: { act: "fly", object: "drone-case" }, effects: e(0, 320, 15, 0.1, 9, 0, -16, 2), adds: { kg: 15, hours: 1 }, src: ["handbook"],
        after: "What a view. Is that every gull on the island?",
        note: "The drone gave a height nothing else could. It also flew near a nesting shore, so it needed Anahera's advice first." }
    ]
  },
  {
    id: "camera-batteries", title: "Keep the batteries charged", core: false, by: 900, where: "Charging bench",
    act: ["connect", "switch", "carry"],
    steps: ["Sort full batteries from flat ones", "Plug in the ones you need", "Label the shelf"],
    objects: ["charger", "camera-battery", "battery-labels", "solar-bench"],
    meter: "Charge lights and the bench meter", values: ["chargersOn"], usual: "all-chargers",
    before: "Twenty batteries, and nobody knows which are full.",
    during: "Green means go. Orange means don't you dare.",
    ask: "What do you leave plugged in overnight, and does it need to be?",
    methods: [
      { id: "all-chargers", name: "Everything on charge all day", how: "Fill every charger and leave them switched on.",
        done: { act: "connect", object: "charger" }, effects: e(0, 90, 3, 2, 0, 0, 0, 0), adds: { hours: 12 },
        after: "Nobody will run out. The bench is roasting.",
        note: "Leaving every charger on was the least trouble, once the extra chargers were hired. Full batteries sat warm on the bench and the chargers kept drawing." },
      { id: "label-and-rotate", name: "Label and rotate", how: "Label the batteries full, in use and flat, and charge one row at a time.",
        done: { act: "label", object: "battery-labels" }, effects: e(0, 0, 9, 0.8, 0, 0, 0, 0), adds: { hours: 8 },
        after: "Three rows, three labels. My heart is at peace.",
        note: "With labels on, fewer chargers ran, and everyone could see what was ready." },
      { id: "solar-bench", name: "The solar bench", how: "Carry the flat batteries outside and plug them into the solar bench.",
        done: { act: "connect", object: "solar-bench" }, effects: e(0, 0, 7, 0, 0, 0, 0, 2),
        after: "Working nicely. Shall we not look at that cloud?",
        note: "A small solar bench suited small batteries. It stopped being useful when the cloud came over." }
    ]
  }]
},
{
  id: "set", name: "Villa set", crew: "dilnoza",
  need: "The villa has three walls missing where the kitchen should be. Dilnoza needs walls, something to put against them and a plan for tonight.",
  hello: "Knock on that wall. Go on. It's older than all of us.",
  tasks: [
  {
    id: "set-walls", title: "Give the kitchen its walls", core: true, by: 780, where: "Villa, back room",
    act: ["carry", "load", "connect", "ask"],
    steps: ["Stand where the camera will stand", "Decide what fills the gap", "Bring it, fix it and look again through the viewfinder"],
    objects: ["ply-sheets", "saw-bench", "reclaimed-flats", "villa-wall", "viewfinder", "tracking-markers", "screws"],
    meter: "Viewfinder frame, showing what the camera sees", values: ["wallsBuilt", "kg"], usual: "new-ply",
    before: "Three walls by two o'clock. How do you want to do it?",
    during: "Hold that corner. No, higher.",
    ask: "How much of your last set was ever in shot?",
    methods: [
      { id: "new-ply", name: "Build new walls", how: "Carry fresh ply to the saw bench, cut it and nail the walls up.",
        done: { act: "cut", object: "saw-bench" }, effects: e(220, 900, 36, 3, 8, -4, -4, 0), adds: { kg: 600, hours: 3 },
        after: "Exactly what she drew. Shame about tomorrow.",
        note: "New walls fitted the design to the centimetre. The carbon is in the material, and this set is wanted for a single day." },
      { id: "reclaimed-flats", name: "Reclaimed flats from the mainland", how: "Carry the used flats up from the boat, fill the holes and screw them together.",
        done: { act: "screw", object: "reclaimed-flats" }, effects: e(35, 520, 42, 0.5, 6, -1, 0, 1), adds: { kg: 800, hours: 2 },
        after: "These have been a hospital and a submarine. Now they're a kitchen.",
        note: "The flats had already been built once, so little new material was needed. They were heavy and used up space on the boat." },
      { id: "use-the-villa", name: "Turn the scene to face a real wall", how: "Walk the room with the viewfinder until the old wall works, then agree terms with the owner.",
        done: { act: "ask", object: "villa-wall" }, effects: e(5, 450, 24, 0, 3, 2, -1, 2), adds: { kg: 60 }, 
        after: "The wall was here all along. She'll need to lose one angle.",
        note: "Using the real room avoided a build. The director gave up a camera position and the unit had to respect the house rules." },
      { id: "half-digital", name: "Build half and extend it on a computer", how: "Put up one wall, stick tracking markers where the others would be and note the lens for the effects team.",
        done: { act: "stick", object: "tracking-markers" }, effects: e(75, 1100, 21, 0.5, 5, 0, 0, 2), adds: { kg: 250, hours: 2 },
        after: "So the rest of my wall lives in a computer. Does it need painting?",
        note: "A digital extension saved timber and moved the work to later. The effects team's machines and hours are part of the cost, and both are counted here as an estimate." }
    ]
  },
  {
    id: "set-dressing", title: "Fill the shelves", core: false, by: 820, where: "Kitchen",
    act: ["carry", "ask"],
    steps: ["Look at the empty shelves through the viewfinder", "Go and get what the family would own", "Place it"],
    objects: ["new-furniture-crates", "island-doors", "loan-slips", "prop-shelf", "kitchen-table"],
    meter: "Viewfinder frame", values: ["pieces"], usual: "prop-shelf",
    before: "This family has lived here for sixty years. The shelves say sixty minutes.",
    during: "A bit to the left. People don't line their cups up.",
    ask: "Who near your next location already owns what you are about to buy?",
    methods: [
      { id: "buy-new", name: "Open the crates of new things", how: "Break open the delivery crates and set out the new furniture.",
        done: { act: "open", object: "new-furniture-crates" }, effects: e(90, 480, 9, 0, 5, 0, -1, 0), adds: { kg: 180 },
        after: "Lovely. It smells of glue.",
        note: "New things arrived on time and matched the drawings. They needed ageing to look lived in, and now somebody has to find them a home." },
      { id: "borrow-from-islanders", name: "Borrow from the island", how: "Knock on doors with loan slips and carry back a table, some cups and a clock.",
        done: { act: "ask", object: "island-doors" }, effects: e(3, 260, 24, 0, 7, 4, 0, 2), adds: { kg: 0 },
        after: "That clock belongs to Sabela's mother. Nobody is to breathe on it.",
        note: "Borrowed things came with real wear and real stories. The loan slips and fees matter, because these are people's belongings." },
      { id: "prop-shelf", name: "Use the prop shelf", how: "Choose from what the unit already carries and turn the labels away from camera.",
        done: { act: "carry", object: "prop-shelf" }, effects: e(12, 140, 12, 0, 2, 0, 0, 0), adds: { kg: 90 },
        after: "It'll do from three metres.",
        note: "The prop shelf was quick and already paid for. It was a little anonymous for a family home." }
    ]
  },
  {
    id: "set-strike", title: "Take it down", core: false, by: 1135, where: "Kitchen, after the last shot",
    act: ["carry", "load", "ask"],
    steps: ["Wait for the all-clear", "Take the walls down", "Send every piece somewhere"],
    objects: ["wrecking-bar", "skip", "drill", "label-gun", "handcart", "boat-gauge"],
    meter: "Boat gauge and the skip", values: ["kgHome", "kgWasted"], usual: "skip",
    before: "Last boat at seven. Where is all this going?",
    during: "Watch for nails.",
    ask: "Where is the last thing you built for a film now?",
    methods: [
      { id: "skip", name: "Break it up for the skip", how: "Take the wrecking bar to the walls and throw the pieces in the skip.",
        done: { act: "break", object: "wrecking-bar" }, effects: e(0, 320, 10, 0, 0, 1, -5, 0), adds: { home: 1, waste: 0.1 },
        after: "Ten minutes. I try not to think about it.",
        note: "The skip was fast at the end of a long day. It goes home by boat and is paid for by weight, and the material is finished." },
      { id: "unscrew-and-label", name: "Unscrew, label and return", how: "Take the screws out, label each flat and stack them for the depot.",
        done: { act: "label", object: "label-gun" }, effects: e(0, -200, 27, 0, 0, -4, 0, 0), adds: { home: 0.9, waste: 0 },
        after: "Wall three, left side. Somebody will thank us for that label.",
        note: "Flats that go back labelled can be hired again, and the depot returned some money. It kept tired people working for longer." },
      { id: "hand-it-on", name: "Offer it to the island", how: "Ask at the co-op who could use the timber, then cart it to their gate.",
        done: { act: "ask", object: "handcart" }, effects: e(0, 40, 20, 0, 0, 3, 0, 1), adds: { home: 0.1, waste: 0 },
        after: "The school wants the lot for a stage. They asked first about paint.",
        note: "Handing it on saved the weight on the boat. It only counts as reuse if somebody truly wants it, so asking came first." }
    ]
  }]
},
{
  id: "catering", name: "Field kitchen", crew: "tevita",
  need: "Tevita cooks for the whole unit from one tent. He needs crates filled, a head count he can trust and something to serve on.",
  hello: "Hungry crews make bad films. I have proof.",
  tasks: [
  {
    id: "catering-crates", title: "Fill the crates", core: true, by: 720, where: "Kitchen tent, the cart and the co-op box",
    act: ["carry", "load", "ask"],
    steps: ["Take four empty crates", "Fill them from wherever you like", "Set them on the kitchen table"],
    objects: ["food-crate", "import-freezer", "grower-cart", "fish-box", "kitchen-table"],
    meter: "Kitchen scales and the menu board, which rewrites itself", values: ["meat", "fish", "plant"], usual: "half-and-half",
    before: "Four crates and I can feed everybody. What goes in them is up to you.",
    during: "That cart was a field at six this morning.",
    ask: "What was served on your last shoot, and did anyone choose it on purpose?",
    methods: [
      { id: "import-freezer", name: "Mostly meat from the freezer", how: "Fill three or four crates from the imported freezer.",
        done: { act: "load", object: "import-freezer" }, effects: e(0, 420, 9, 2.5, 0, 4, -1, 0), adds: { kg: 120, plate: 10.2, hours: 13 }, basis: "sourced ratio", src: ["diets"],
        after: "Burgers it is. Nobody will complain, and nobody will hurry.",
        note: "A day of high-meat eating counts for about four times as much as a day without animal products in the study used here. The freezer also ran all day." },
      { id: "half-and-half", name: "Some of each", how: "Split the crates between the freezer and the grower's cart.",
        done: { act: "load", object: "food-crate" }, effects: e(0, 380, 15, 1.5, 0, 5, 0, 0), adds: { kg: 70, plate: 7, hours: 13 }, basis: "sourced ratio", src: ["diets"],
        after: "Something for everyone. That's a quiet kitchen for me.",
        note: "A mixed menu kept people happy. Its footprint sits between the freezer and the cart, and it falls further if beef is the part you drop." },
      { id: "co-op-fish", name: "Fish and vegetables from the island", how: "Carry the co-op's fish box over and top up the crates from the cart.",
        done: { act: "carry", object: "fish-box" }, effects: e(0, 520, 21, 0.3, 0, 6, -2, 1), adds: { kg: 0, plate: 4.7, hours: 6 }, basis: "sourced ratio", src: ["diets"],
        after: "Landed at five. I'm nearly emotional.",
        note: "The money stayed on the island and nothing crossed on the boat. The catch depends on the day, and on the co-op fishing within its limits." },
      { id: "grower-cart", name: "All from the grower's cart", how: "Fill every crate from Sabela's cart.",
        done: { act: "load", object: "grower-cart" }, effects: e(0, 300, 24, 0, 0, -2, 1, 1), adds: { kg: 0, plate: 2.5 }, basis: "sourced ratio", src: ["diets"],
        after: "I can make this sing. You can tell the riggers.",
        note: "An all-plant menu had the smallest footprint here and cost the least. Some of the crew felt it had been decided for them." }
    ]
  },
  {
    id: "catering-numbers", title: "Get the head count right", core: false, by: 720, where: "Kitchen hatch",
    act: ["ask", "measure", "carry"],
    steps: ["Find out how many are eating", "Tell Tevita", "Set out the plates"],
    objects: ["call-sheet", "plate-stack", "sign-in-tags", "kitchen-tablet", "crew-tables"],
    meter: "Stack of plates against the number of tags", values: ["plates", "people"], usual: "pile-on-extra",
    before: "Last week I cooked for sixty and forty came. Give me a number.",
    during: "Count the tags twice.",
    ask: "How much food was left at your last wrap, and where did it go?",
    methods: [
      { id: "pile-on-extra", name: "Put out plenty extra", how: "Stack another ten plates on top, to be safe.",
        done: { act: "carry", object: "plate-stack" }, effects: e(0, 150, 3, 0, 0, 2, -1, 0), adds: { factor: 1.25 },
        after: "No one goes hungry. I'll be scraping trays at four.",
        note: "Cooking extra felt safe. About a fifth of the food was thrown away, along with everything it took to grow it." },
      { id: "count-the-tags", name: "Count the sign-in tags", how: "Take the call sheet to the tag board and count who is on the island.",
        done: { act: "count", object: "sign-in-tags" }, effects: e(0, 0, 9, 0, 0, 0, 0, 0), adds: { factor: 1 },
        after: "Same number twice. I could get used to you.",
        note: "The tags showed who had actually arrived. It took a few minutes and needed no kit." },
      { id: "ask-the-crew", name: "Go round and ask", how: "Walk round the unit with the call sheet and write down who eats what.",
        done: { act: "ask", object: "crew-tables" }, effects: e(0, 20, 21, 0, 0, 5, 0, 0), adds: { factor: 1 },
        after: "Two allergies I'd never have known about. Thank you.",
        note: "Asking people took longest and found out the most. They ate better because they had been asked." },
      { id: "ordering-tool", name: "Use the ordering tool", how: "Scan the call sheet into the kitchen tablet and let it work out the order.",
        done: { act: "scan", object: "kitchen-tablet" }, effects: e(1, 60, 4, 0, 0, 0, 0, 1), adds: { factor: 1.05 }, ai: true,
        aiNote: "The tool runs in a data centre. The point charged here is an estimate, and it reads the call sheet as it was last night.",
        after: "Very neat. It doesn't know Marek went home sick.",
        note: "The tool was quick and close, because a call sheet already holds most of the answer. It could not see changes made this morning." }
    ]
  },
  {
    id: "catering-service", title: "Set out lunch", core: false, by: 770, where: "Lunch tables",
    act: ["carry", "connect", "ask"],
    steps: ["Choose what people eat from", "Set the tables", "Set up what happens afterwards"],
    objects: ["paper-plates", "enamel-plates", "wash-station", "water-heater", "refill-tap", "lunch-tins", "bins"],
    meter: "Bin scales at the end of lunch", values: ["wasteKg"], usual: "disposables",
    before: "Paper, plates, or they bring their own. Somebody's washing up either way.",
    during: "Bins at that end, please, out of the wind.",
    ask: "What did your last crew eat and drink out of, and who dealt with it afterwards?",
    methods: [
      { id: "disposables", name: "Paper plates and cups", how: "Open the packs of plates and put a bin at each end.",
        done: { act: "open", object: "paper-plates" }, effects: e(25, 90, 3, 0, 0, 0, -5, 0), adds: { kg: 60 }, src: ["handbook"],
        after: "Done in two minutes. There goes one down the beach.",
        note: "Disposables saved labour at lunch. They went home on the boat as rubbish, apart from the ones the wind took." },
      { id: "wash-station", name: "Real plates and a wash station", how: "Lay out enamel plates, fill the sinks and plug in the water heater.",
        done: { act: "connect", object: "wash-station" }, effects: e(5, 130, 18, 3, 0, 2, -1, 0), adds: { kg: 40, hours: 3 }, src: ["handbook"],
        after: "Feels like a proper lunch. Who's drying?",
        note: "Plates that get washed can be used all year. They needed hot water and somebody's time." },
      { id: "own-tins", name: "Everyone brings a tin", how: "Hand out lunch tins at the hatch and point people to the refill tap.",
        done: { act: "hand out", object: "lunch-tins" }, effects: e(2, 40, 9, 0, 0, -3, 0, 1), adds: { kg: 15 },
        after: "Half of them have already lost the lid.",
        note: "Tins cut the waste and the washing up. They asked something of every person, at the end of their own busy morning." }
    ]
  }]
},
{
  id: "weather", name: "Lookout", crew: "eluned",
  need: "Eluned has to lock the running order after lunch. She needs a forecast she believes and a camera that stays dry.",
  hello: "Best view on the island, and I only come up here to worry.",
  tasks: [
  {
    id: "weather-read", title: "Read the weather", core: true, by: 825, where: "Lookout mast",
    act: ["connect", "measure", "ask"],
    steps: ["Look south-west", "Get a forecast", "Write it on Eluned's board"],
    objects: ["anemometer", "mast-rope", "log-board", "phone", "harbour-radio", "forecast-tablet"],
    meter: "Spinning cups on the mast and the wind dial", values: ["windNow", "squallAt"], usual: "check-a-phone",
    before: "That cloud wasn't there at breakfast. When does it get here?",
    during: "Hold the rope and let the cups spin up.",
    ask: "Who near your next location knows its weather better than your phone does?",
    methods: [
      { id: "raise-the-mast", name: "Raise the wind meter", how: "Pull the wind meter up the mast, read the dial for a while and log the gusts.",
        done: { act: "measure", object: "anemometer" }, effects: e(0, 0, 18, 0, 0, 0, 0, 0),
        after: "Gusts climbing every ten minutes. I'd say twenty past two.",
        note: "Measuring on the spot showed the wind rising and gave the unit a time to work to. It meant standing on a hill for a while." },
      { id: "check-a-phone", name: "Look at a phone", how: "Hold the phone up and read the regional forecast.",
        done: { act: "read", object: "phone" }, effects: e(0, 0, 2, 0, 0, 0, 0, 2),
        after: "Rain at four, it says. For somewhere forty miles away.",
        note: "The regional forecast had the right weather at the wrong time. An island's weather can arrive earlier than the mainland's." },
      { id: "ask-the-harbour", name: "Radio the harbour hut", how: "Pick up the harbour radio and ask Baptiste what he sees.",
        done: { act: "ask", object: "harbour-radio" }, effects: e(0, 0, 10, 0, 0, 2, 0, 1),
        after: "He says the boats are coming in early. That tells me enough.",
        note: "People who work on this water watch it every day. Baptiste gave no exact time, and he was right about the afternoon." },
      { id: "forecast-tool", name: "Run the forecast tool", how: "Open the tablet, give it the mast position and wait for a local forecast.",
        done: { act: "run", object: "forecast-tablet" }, effects: e(2, 90, 5, 0, 0, 0, 0, 0), ai: true,
        aiNote: "The computing happens somewhere else, and the points here are an estimate. The hire fee is part of the cost as well.",
        after: "Fourteen twenty, eighty per cent. I still want to look out of the tent.",
        note: "The tool turned wide forecasts into a local one in minutes. It gave a probability, which somebody then had to act on." }
    ]
  },
  {
    id: "weather-schedule", title: "Move the scene cards", core: true, by: 825, where: "Schedule board at the lookout",
    act: ["carry", "ask"],
    steps: ["Read the three scene cards", "Move them, or leave them", "Tell the unit on the radio"],
    objects: ["schedule-board", "scene-card-12a", "scene-card-12b", "scene-card-12c", "radio"],
    meter: "The board, with the squall drawn across it once it is known", values: ["order"], usual: "hold-the-plan",
    before: "Terrace at two, kitchen at four. That's the plan. Do we still like it?",
    during: "Move a card and forty people move with it.",
    ask: "What was your plan for rain last time, and who knew about it?",
    methods: [
      { id: "swap-kitchen-forward", name: "Bring the kitchen scene forward", how: "Slide the kitchen card into the two o'clock slot and the terrace card behind it.",
        done: { act: "move", object: "scene-card-12a" }, effects: e(0, 120, 15, 0, 1, -1, 0, 0),
        after: "Kitchen first. Everybody inside by two, please.",
        note: "The indoor scene went where the rain was going to be. Lighting and make-up had to be ready two hours sooner, and the extra hands for that were paid." },
      { id: "hold-the-plan", name: "Hold the plan", how: "Leave the cards where they are and tell the unit to carry on.",
        done: { act: "wait", object: "schedule-board" }, effects: e(0, 0, 0, 0, 0, 0, 0, 3),
        after: "Terrace at two, then. Somebody find me a big umbrella.",
        note: "Keeping the plan saved everyone a change. It also left the outdoor scene in the path of the squall." },
      { id: "film-the-rain", name: "Use the rain", how: "Walk the terrace card over to Oonagh and ask whether the scene could happen in the storm.",
        done: { act: "ask", object: "scene-card-12b" }, effects: e(0, 150, 6, 0, 8, -8, 0, 3),
        after: "Two sisters arguing in that? Yes. Yes, please.",
        note: "The weather became part of the scene, and the director liked it better than the plan. The crew got wet, and dry clothes and hot drinks had to be ready." },
      { id: "shorten-the-terrace", name: "Cut the terrace scene down", how: "Go through the card with a pencil and keep three shots that can be done before two.",
        done: { act: "mark", object: "scene-card-12b" }, effects: e(0, 0, -10, 0, -6, 0, 0, 1),
        after: "Three shots, all in before the rain. She's gone a bit quiet.",
        note: "Dropping shots gave the unit time back and kept people dry. The scene lost some of what the director had planned." }
    ]
  },
  {
    id: "weather-cover", title: "Protect the camera", core: true, by: 850, where: "Camera position at the villa",
    act: ["carry", "connect"],
    steps: ["Watch the wind dial climb", "Get to the camera", "Do something about it before 14:20"],
    objects: ["rain-cover", "plastic-roll", "tape", "camera-on-tripod", "villa-porch"],
    meter: "Wind dial and the first drops on the lens", values: ["secondsToSpare"], usual: "plastic-and-tape",
    before: "If that lens gets wet, we stop. You've got until twenty past.",
    during: "Pull it right down over the back.",
    ask: "Where is the rain cover for the camera you use, and have you ever fitted it?",
    methods: [
      { id: "fitted-cover", name: "Pull on the fitted cover", how: "Fetch the rain cover from its hook, pull it over the camera and do up the straps.",
        done: { act: "strap", object: "rain-cover" }, effects: e(0, 60, 7, 0, 0, 0, 0, 0),
        after: "Snug. We can shoot through that.",
        note: "A cover made for the camera let it keep working in the rain. It dries out and goes back on the hook." },
      { id: "plastic-and-tape", name: "Plastic sheet and tape", how: "Tear a length of plastic off the roll and tape it round the camera.",
        done: { act: "tape", object: "plastic-roll" }, effects: e(3, 10, 3, 0, 0, 0, -3, 1),
        after: "Ugly, but it's dry. Mind the lens.",
        note: "Plastic was quick and kept most of the water off. It steamed up, and it was rubbish by three o'clock." },
      { id: "carry-it-in", name: "Carry it to the porch", how: "Lift the camera off the terrace, tripod and all, and take it under the porch roof.",
        done: { act: "carry", object: "camera-on-tripod" }, effects: e(0, 0, 14, 0, 0, -2, 0, 0),
        after: "Heavier than it looks, isn't it?",
        note: "Moving the camera under a roof cost nothing. It took two people and the shot had to be set up again." },
      { id: "leave-it", name: "Leave it where it is", how: "Trust the sky and walk on.",
        done: { act: "wait", object: "camera-on-tripod" }, effects: e(0, 0, 0, 0, 0, 0, 0, 3),
        after: "Bold.",
        note: "Leaving it saved a few minutes. What happened next depended on where the camera was standing." }
    ]
  }]
},
{
  id: "data", name: "Tech cabin", crew: "nayeli",
  need: "Nayeli gets the only copies of the day's work on small cards. She needs them safe, and she would like the cabin to stop humming.",
  hello: "Shoes off, please. The whole film is in this room.",
  tasks: [
  {
    id: "data-backup", title: "Copy the cards", core: true, by: 1130, where: "Copy desk",
    act: ["carry", "connect", "measure"],
    steps: ["Take the card case from the camera assistant", "Put the cards in the reader", "Decide where the copies go"],
    objects: ["card-case", "card-reader", "drive-a", "drive-b", "server-rack", "satellite-dish"],
    meter: "Progress bar and the cabin's power meter", values: ["copies", "verified"], usual: "two-checked-drives",
    before: "These are the only copies in the world. No pressure.",
    during: "Don't pull it until the light goes green.",
    ask: "If your laptop vanished tonight, what footage would you lose?",
    methods: [
      { id: "two-checked-drives", name: "Two drives, both checked", how: "Plug in two drives, copy to both, run the check and put the second in a different building.",
        done: { act: "verify", object: "drive-b" }, effects: e(0, 180, 12, 0.4, 0, 1, 0, 0), adds: { hours: 8 },
        after: "Matched, both of them. I'll sleep tonight.",
        note: "Two checked copies in two places protected the day's work. The drives drew very little and could be unplugged when they were done." },
      { id: "server-all-day", name: "The server, always on", how: "Switch on the server rack and let it copy everything as it comes in.",
        done: { act: "switch on", object: "server-rack" }, effects: e(0, 350, 5, 2.5, 0, 2, 0, 0), adds: { hours: 13 },
        after: "It does it all. It also heats the cabin.",
        note: "The server copied automatically and freed Nayeli for other work. It ran at full power all day for a few hours of copying." },
      { id: "one-copy", name: "One quick copy", how: "Copy the cards to a single drive and hand the cards back to camera.",
        done: { act: "copy", object: "drive-a" }, effects: e(0, 40, 3, 0.2, 0, -2, 0, 3), adds: { hours: 4 },
        after: "One copy. I'm going to stand next to it.",
        note: "A single copy was fast and cheap. Once the cards are wiped, everything depends on one drive." },
      { id: "drive-and-satellite", name: "One drive and an upload", how: "Copy to a drive, then point the dish and send a second copy to the mainland.",
        done: { act: "aim", object: "satellite-dish" }, effects: e(12, 320, 8, 0.6, 1, 1, 0, 1), adds: { hours: 10 },
        after: "Safe on two sides of the water, if the link holds.",
        note: "The second copy left the island without a boat. Sending and storing it uses energy somewhere else, counted here as an estimate." }
    ]
  },
  {
    id: "data-edit", title: "Get footage to the editor", core: false, by: 1130, where: "Edit desk",
    act: ["connect", "switch", "ask"],
    steps: ["Ask the editor what she needs tonight", "Set up how she gets it", "Watch the cabin meter"],
    objects: ["edit-station", "proxy-switch", "cloud-terminal", "sorting-tablet", "power-meter"],
    meter: "Cabin power meter", values: ["terabytes", "kW"], usual: "full-size",
    before: "The editor wants to see it tonight. How big does it have to be?",
    during: "Watch the needle when that starts.",
    ask: "What do you keep at full size that nobody will ever watch again?",
    methods: [
      { id: "full-size", name: "Full-size files on the edit station", how: "Switch on the big edit station and load the camera files as they are.",
        done: { act: "switch on", object: "edit-station" }, effects: e(0, 200, 3, 3, 2, 0, 0, 0), adds: { hours: 6 },
        after: "Every pixel. Hear the fan?",
        note: "Full files showed focus and noise clearly. For choosing takes, the station worked far harder than it needed to." },
      { id: "make-proxies", name: "Make small copies first", how: "Turn the proxy switch, let the small files build, then shut the big station down.",
        done: { act: "switch", object: "proxy-switch" }, effects: e(0, 60, 12, 1, 2, 0, 0, 0), adds: { hours: 5 },
        after: "She can cut that on a laptop. I'm turning the big one off.",
        note: "Proxies are small stand-ins for the camera files. Making them took a while, and after that the edit ran on a laptop." },
      { id: "cloud-edit", name: "Edit in the cloud", how: "Connect the terminal, send the files up and give the editor a login.",
        done: { act: "connect", object: "cloud-terminal" }, effects: e(18, 260, 6, 0.5, 1, 3, 0, 1), adds: { hours: 8 },
        after: "She's working from her kitchen. The meter here has barely moved.",
        note: "The editor stayed at home and the cabin went quiet. The work moved to a data centre, so the points are an estimate of power used elsewhere." },
      { id: "sorting-tool", name: "Let a tool sort the takes", how: "Point the sorting tablet at the day's folder, then check its list before anything is hidden.",
        done: { act: "check", object: "sorting-tablet" }, effects: e(4, 110, 8, 1.2, 3, -1, 0, 1), adds: { hours: 5 }, ai: true,
        aiNote: "The points stand for computing on the tablet and in a data centre. The time to check its list is included.",
        after: "It binned the best take because she looked away. I put it back.",
        note: "The tool found repeats and false starts quickly. It judged performance badly, so a person went through the list before anything was hidden." }
    ]
  },
  {
    id: "data-boats", title: "The missing shot", core: false, by: 1060, where: "Tech cabin screen",
    act: ["ask", "drive", "measure"],
    steps: ["Listen to what Oonagh wants", "Look for a way to get it", "Agree it with her"],
    objects: ["radio", "boat", "archive-drawer", "image-tablet", "cut-list"],
    meter: "The gap in the edit on Nayeli's screen", values: ["seconds"], usual: "film-the-boats",
    before: "She wants fishing boats coming home behind the last line. We don't have it.",
    during: "How long is it on screen? Four seconds?",
    ask: "When would you be happy to show an audience a picture that nobody filmed? How would you tell them?",
    methods: [
      { id: "film-the-boats", name: "Go out and film it", how: "Take the small boat and a camera and wait for the co-op's boats off the point.",
        done: { act: "film", object: "boat" }, effects: e(0, 260, 27, 0, 7, 1, -2, 1), adds: { litres: 14 },
        after: "One of them waved. We're keeping that.",
        note: "The real boats came with real faces on deck. Filming them took a boat trip and half an hour." },
      { id: "generate-it", name: "Generate it on a computer", how: "Describe the shot to the image tablet, sort through the tries and log it as generated.",
        done: { act: "log", object: "image-tablet" }, effects: e(8, 140, 12, 0, 3, -3, 0, 2), ai: true, src: ["aiEnergy"],
        aiNote: "Each try uses computing, and suppliers rarely publish how much for moving pictures. The points are an estimate, set high on purpose.",
        after: "Thirty tries. The boats are fine, but that isn't our harbour.",
        note: "It avoided a trip and gave a usable four seconds. The co-op's boats were replaced by invented ones, and the audience should be told." },
      { id: "archive-shot", name: "Find it in the archive", how: "Go through the archive drawer, find boats from an earlier shoot and fill in the licence.",
        done: { act: "find", object: "archive-drawer" }, effects: e(1, 180, 7, 0, 3, 0, 0, 0),
        after: "Same light, ten years ago. That red one sank.",
        note: "Someone had already filmed it. The licence paid them, and the match was close without being perfect." },
      { id: "do-without", name: "Do without it", how: "Play the scene to Oonagh with the gap closed and let her decide.",
        done: { act: "play", object: "cut-list" }, effects: e(0, 0, 6, 0, -2, 1, 0, 0),
        after: "She watched it twice. Then she said, 'Fine, it's better on her face.'",
        note: "Taking a shot out cost nothing to make. It asked for a careful conversation, and the scene became a little smaller." }
    ]
  }]
}
];

for (const a of areas) for (const t of a.tasks) { t.area = a.id; for (const m of t.methods) { m.basis = m.basis || "illustrative"; m.adds = m.adds || {}; } }

const TASKS = {}, METHOD = {};
for (const a of areas) for (const t of a.tasks) { TASKS[t.id] = t; for (const m of t.methods) METHOD[t.id + "/" + m.id] = m; }
export const usualDay = Object.fromEntries(Object.values(TASKS).map(t => [t.id, t.usual]));
export const task = id => TASKS[id];
export const method = (taskId, methodId) => METHOD[taskId + "/" + methodId];

// ------------------------------------------------------------------ links between areas
// kind "sum": the numbers join up inside resolve(). kind "event": something the student sees later in the day.
// when(c, s): c is the full set of choices, s the running state (peak, capacity, lunch, minutes).
export const links = [
  { id: "lamps-to-generator", kind: "sum", from: ["lighting-key", "lighting-terrace", "lighting-standby"], to: "power",
    says: "Lamps are usually the biggest load of the day, so they decide how hard the generator works and how large it has to be." },
  { id: "cases-to-boat", kind: "sum", from: ["camera-package", "camera-move", "lighting-key", "lighting-terrace", "set-walls", "set-dressing", "set-strike", "catering-crates", "catering-service"], to: "transport",
    says: "Everything opened today goes home tonight. Every 1,000 kg is another boat run." },
  { id: "flats-by-boat", kind: "sum", from: ["set-walls", "set-strike"], to: "transport",
    says: "Reclaimed flats save material and weigh 800 kg. They cross the water once to get here, and again if they go home." },
  { id: "drums-to-generator", kind: "sum", from: ["transport-fuel"], to: "power",
    says: "The drum chosen at the jetty feeds the boat and the generators. There are 120 litres of HVO, so a day that burns less fuel gets more out of it." },
  { id: "freezer-to-generator", kind: "sum", from: ["catering-crates", "catering-service"], to: "power",
    says: "The imported freezer and the water heater run on the same supply as the lamps." },
  { id: "people-to-plates", kind: "sum", from: ["transport-crossing", "catering-numbers"], to: "catering",
    says: "A smaller unit needs fewer meals. Extra plates multiply whatever is on the menu." },
  { id: "cards-to-cabin", kind: "sum", from: ["camera-package", "data-edit"], to: "data",
    says: "More cameras fill more cards. The edit station runs longer to deal with them." },
  { id: "cloud-over-panels", kind: "sum", from: ["power-source", "weather-read"], to: "power",
    says: "Afternoon cloud cuts what the panels can give, so the backup set does more." },

  { id: "breaker-trips", kind: "event", from: ["power-source", "lighting-key"], to: "power", at: 855, who: "kwabena",
    when: (c, s) => s.peak > day.power.trip * s.capacity,
    effects: e(0, 0, 20, 0, -3, -2, 0, 0),
    see: "The villa goes dark and the kitchen fan winds down.",
    say: "That's the breaker. Who switched on what?",
    note: "The busiest moment asked for more than 85% of what the supply could give. A smaller load or a bigger supply would both have prevented it." },
  { id: "spare-set-idling", kind: "event", from: ["power-read", "power-source"], to: "power", at: 795, who: "kwabena",
    when: c => c["power-read"] === "trust-labels" && c["power-source"] !== "two-diesels",
    effects: e(0, 0, 0, 0, 0, -1, -1, 0), litres: 18,
    see: "A second generator is running beside your supply with nothing plugged into it.",
    say: "I only had the labels to go on, so I kept one warm.",
    note: "Nobody knew the real load, so a spare engine idled for six hours. A few minutes with the meter would have settled it." },
  { id: "camera-soaked", kind: "event", from: ["weather-cover", "weather-schedule"], to: "camera", at: 862, who: "jisoo",
    when: c => c["weather-cover"] === "leave-it" && ["hold-the-plan", "film-the-rain"].includes(c["weather-schedule"]),
    effects: e(0, 1200, 30, 0, -8, -5, 0, 0),
    see: "Water runs off the lens. Jisoo is holding the camera upside down over a towel.",
    say: "It's in the electronics. I need the spare, and I need ten minutes alone.",
    note: "The squall caught an uncovered camera on the terrace. The insurance excess and the lost time cost far more than any cover." },
  { id: "monitor-soaked", kind: "event", from: ["weather-cover", "weather-schedule"], to: "camera", at: 862, who: "jisoo",
    when: c => c["weather-cover"] === "leave-it" && !["hold-the-plan", "film-the-rain"].includes(c["weather-schedule"]),
    effects: e(0, 250, 8, 0, 0, -2, 0, 0),
    see: "The camera was inside. The monitor and two cables on the terrace were not so lucky.",
    say: "We got away with that one. The monitor didn't.",
    note: "Moving the scene indoors saved the camera. What was left outside still got wet." },
  { id: "lens-steams-up", kind: "event", from: ["weather-cover", "weather-schedule"], to: "camera", at: 872, who: "jisoo",
    when: c => c["weather-cover"] === "plastic-and-tape" && c["weather-schedule"] === "film-the-rain",
    effects: e(0, 0, 10, 0, -4, -1, 0, 0),
    see: "The picture on the monitor has gone milky.",
    say: "It's steaming up under the plastic. Give me a cloth.",
    note: "Damp built up under the plastic and fogged the lens. Filming in a storm needed the cover made for the camera." },
  { id: "terrace-rained-off", kind: "event", from: ["weather-schedule"], to: "set", at: 860, who: "eluned",
    when: c => c["weather-schedule"] === "hold-the-plan",
    effects: e(0, 0, 32, 0, -4, -5, 0, 0),
    see: "The crew squeeze in under the porch, looking at the terrace.",
    say: "Nothing to do but wait. We were two pages in.",
    note: "The outdoor scene was in the path of the squall. The unit stood still until it had passed, then hurried to win back some of the time." },
  { id: "kitchen-goes-dark", kind: "event", from: ["lighting-key", "weather-schedule"], to: "lighting", at: 865, who: "maren",
    when: c => c["lighting-key"] === "daylight-and-boards" && c["weather-schedule"] === "swap-kitchen-forward",
    effects: e(0, 0, 15, 4, -6, -1, 0, 0), kWh: 8,
    see: "The light through the shutters fades from gold to grey in the middle of a line.",
    say: "There goes our sun. Bring me two panels, quickly.",
    note: "The kitchen was lit by daylight, and the new running order put it under the storm. Each choice made sense alone, and nobody had checked them against each other." },
  { id: "wrong-time", kind: "event", from: ["weather-read", "weather-schedule"], to: "weather", at: 858, who: "eluned",
    when: c => c["weather-read"] === "check-a-phone" && c["weather-schedule"] !== "hold-the-plan",
    effects: e(0, 0, 12, 0, 0, -3, 0, 0),
    see: "Crew are still carrying cables across the terrace when the rain starts.",
    say: "The phone said four o'clock. Run!",
    note: "The new plan was built on a forecast for somewhere else. A reading taken on the island would have shown the rain coming nearly two hours sooner." },
  { id: "good-lunch", kind: "event", from: ["catering-crates", "catering-numbers", "catering-service"], to: "catering", at: 830, who: "tevita",
    when: (c, s) => s.lunch >= 10,
    effects: e(0, 0, -12, 0, 1, 2, 0, 0),
    see: "People are back on set before they are called.",
    say: "Clean plates, every one. Off you go, then.",
    note: "People ate well and had been asked what they wanted, and the afternoon started early. The effect of lunch on pace is the game's own assumption." },
  { id: "thin-lunch", kind: "event", from: ["catering-crates", "catering-numbers", "catering-service"], to: "catering", at: 830, who: "tevita",
    when: (c, s) => s.lunch < 0,
    effects: e(0, 0, 15, 0, -1, -3, 0, 0),
    see: "Two riggers are sharing a packet of biscuits behind the store.",
    say: "Half the grips skipped it. You'll feel that by four.",
    note: "The menu was good for the carbon count and nobody had explained it or asked about it. The effect of lunch on pace is the game's own assumption." },
  { id: "tool-missed-the-islanders", kind: "event", from: ["transport-crossing", "catering-numbers"], to: "catering", at: 790, who: "tevita",
    when: c => c["transport-crossing"] === "island-crew" && c["catering-numbers"] === "ordering-tool",
    effects: e(0, 30, 6, 0, 0, -4, 0, 0),
    see: "The island crew are standing at the hatch with no plates left for their diets.",
    say: "The tool had last night's list. These good people weren't on it.",
    note: "The ordering tool worked from an old call sheet. The people hired this morning were missing from it." },
  { id: "card-fault", kind: "event", from: ["data-backup"], to: "data", at: 1000, who: "nayeli",
    when: c => c["data-backup"] === "one-copy",
    effects: e(0, 0, 25, 0, -9, -4, 0, 0),
    see: "A red bar on Nayeli's screen. One file will not open.",
    say: "That's the kitchen close-up. There isn't another copy.",
    note: "One file failed its check and the card had been wiped. The unit filmed the shot again, a little worse and half an hour later." },
  { id: "too-few-hands", kind: "event", from: ["transport-crossing", "camera-package", "camera-move"], to: "camera", at: 1010, who: "jisoo",
    when: c => c["transport-crossing"] === "small-unit" && (c["camera-package"] === "everything" || c["camera-move"] === "track-and-dolly"),
    effects: e(0, 0, 18, 0, 0, -5, 0, 0),
    see: "Four people are trying to do the work of nine.",
    say: "Who else can carry? Anyone?",
    note: "A small unit and a heavy camera plan pulled against each other. Either could have worked with a different partner." },
  { id: "missed-the-sun", kind: "event", from: ["lighting-terrace"], to: "lighting", at: 1105, who: "maren",
    when: (c, s) => c["lighting-terrace"] === "peg-the-sun" && s.minutes > day.time.coverage[0].upTo,
    effects: e(0, 0, 0, 0, -11, -1, 0, 0),
    see: "The pegs are in the right place. The sun is behind the hill.",
    say: "Ten minutes late. We had one chance at that.",
    note: "The plan needed the unit to be ready at 17:50. Delays from earlier in the day used up the light." },
  { id: "borrowed-table-wet", kind: "event", from: ["set-dressing", "weather-schedule"], to: "set", at: 870, who: "dilnoza",
    when: c => c["set-dressing"] === "borrow-from-islanders" && ["hold-the-plan", "film-the-rain"].includes(c["weather-schedule"]),
    effects: e(0, 180, 5, 0, 0, -2, 0, 0),
    see: "The borrowed table is standing in the rain.",
    say: "That's someone's grandmother's table. Get a blanket.",
    note: "Borrowed things were out on the terrace when the squall came. The loan slip said who would pay for repairs, which helped." },
  { id: "birds-up", kind: "event", from: ["transport-haul", "camera-move"], to: "weather", at: 700, who: "anahera",
    when: c => c["transport-haul"] === "dune-shortcut" || c["camera-move"] === "drone",
    effects: e(0, 0, 12, 0, -2, -1, 0, 0),
    see: "A white cloud of birds is circling over the dunes, calling.",
    say: "They're off their eggs. Everyone stops until they settle.",
    note: "Disturbed birds leave nests uncovered. Work stopped until they came down, and sound could not record over the noise." },
  { id: "flat-batteries", kind: "event", from: ["camera-batteries", "camera-package"], to: "camera", at: 930, who: "jisoo",
    when: c => c["camera-batteries"] === "solar-bench" && ["everything", "two-bodies"].includes(c["camera-package"]),
    effects: e(0, 0, 12, 0, -1, 0, 0, 0),
    see: "Orange lights along the whole bench.",
    say: "No sun, no charge, and two cameras to feed.",
    note: "The solar bench could keep one camera going. Cloud and a second body were too much for it." }
];

// ------------------------------------------------------------------ the sums
const round = (n, d = 0) => { const k = 10 ** d; return Math.round(n * k) / k; };
const clamp = n => Math.max(0, Math.min(100, n));

export function resolve(choices = {}) {
  const c = { ...usualDay };
  for (const k of Object.keys(choices || {})) if (METHOD[k + "/" + choices[k]]) c[k] = choices[k];
  const m = id => METHOD[id + "/" + c[id]];
  const add = id => m(id).adds;
  const total = { carbon: 0, budget: 0, minutes: 0, quality: measures.quality.start, welfare: measures.welfare.start, habitat: measures.habitat.start, risk: 0 };
  const byArea = Object.fromEntries(areas.map(a => [a.id, 0]));
  const take = (fx, area) => { for (const k in total) total[k] += fx[k] || 0; if (area) byArea[area] += fx.carbon || 0; };
  for (const id in TASKS) take(m(id).effects, TASKS[id].area);

  // Power: what is on at the busiest moment, and the energy used over the day.
  const P = day.power;
  const lampShare = add("lighting-standby").share;
  const cards = add("camera-package").tb / 2.5; // the edit works longer when there are more cards
  const loads = [{ what: "base", area: "power", kW: P.base.kW, hours: P.base.hours }];
  for (const id in TASKS) {
    const kW = m(id).effects.power; if (!kW) continue;
    let hours = add(id).hours || 0;
    if (id === "lighting-key") hours *= lampShare;
    if (id === "data-edit") hours *= cards;
    loads.push({ what: id, area: TASKS[id].area, kW, hours: round(hours, 2) });
  }
  // The kitchen lamps and the terrace lamp are never on together. The saw and the buggy finish before shooting starts.
  const off = c["lighting-key"] && m("lighting-key").effects.power >= m("lighting-terrace").effects.power ? "lighting-terrace" : "lighting-key";
  const early = ["set-walls", "transport-haul", off];
  const peak = loads.filter(l => !early.includes(l.what)).reduce((s, l) => s + l.kW, 0);
  let kWh = loads.reduce((s, l) => s + l.kW * l.hours, 0);
  const S = P.supply[c["power-source"]];
  const lunch = m("catering-crates").effects.welfare + m("catering-numbers").effects.welfare + m("catering-service").effects.welfare;

  const state = { peak: round(peak, 1), capacity: S.capacity, lunch, minutes: total.minutes };
  const fired = [];
  let extraLitres = 0;
  const fire = l => { fired.push(l.id); take(l.effects, l.to); extraLitres += l.litres || 0; kWh += l.kWh || 0; state.minutes = total.minutes; };
  for (const l of links) if (l.kind === "event" && l.id !== "missed-the-sun" && l.when(c, state)) fire(l);
  const sun = links.find(l => l.id === "missed-the-sun"); // last, because it depends on every other delay
  if (sun.when(c, state)) fire(sun);

  const free = Math.min(kWh, S.battery + S.solar * 0.6); // cloud leaves 60% of the panels' day
  const fromSet = (kWh - free) / (S.battery ? 1 - P.batteryLoss : 1);
  const wanted = S.battery ? fromSet / (0.8 * S.rated) : 11;
  const asked = add("power-running").hours;
  // With the automatic starter, only one of the two big sets runs unless both are needed.
  const full = S.rated * P.litresPerKWh * (asked === "demand" && c["power-source"] === "two-diesels" ? 0.5 : 1);
  const hours = asked === "demand" ? wanted : S.battery ? Math.max(wanted, Math.min(asked, wanted * 1.5)) : Math.max(asked, fromSet / S.rated);
  const genLitres = P.idleShare * full * hours + (1 - P.idleShare) * P.litresPerKWh * fromSet + extraLitres;

  // Boats: people, then freight.
  const cr = add("transport-crossing"), B = day.boats, slow = c["transport-fuel"] === "diesel-slow" ? B.slow : 1;
  const wall = add("set-walls").kg, strike = add("set-strike");
  const kgHome = ["camera-package", "camera-move", "lighting-key", "lighting-terrace", "catering-service"].reduce((s, id) => s + (add(id).kg || 0), 0)
    + add("set-dressing").kg + wall * strike.home;
  const kg = B.baseKg + kgHome + wall + add("catering-crates").kg;
  const freightRuns = Math.ceil(kg / B.shuttle.kg);
  const boatLitres = (cr.crossings * B[cr.boat].litres + freightRuns * B.shuttle.litres + (add("data-boats").litres || 0)) * slow;

  // Carbon that depends on more than one choice. HVO covers the first 120 litres and diesel the rest.
  const allLitres = boatLitres + genLitres, green = c["transport-fuel"].startsWith("hvo") ? Math.min(allLitres, P.greenDrums) : 0;
  const perLitre = P.dieselPoints * (green * P.fuel[c["transport-fuel"]] + allLitres - green) / (allLitres || 1);
  const people = cr.people, plates = people * add("catering-numbers").factor;
  const joined = {
    transport: boatLitres * perLitre,
    power: genLitres * perLitre + Math.min(kWh, S.battery) * P.mainsPoints,
    catering: plates * add("catering-crates").plate,
    set: wall * strike.waste
  };
  for (const k in joined) { total.carbon += joined[k]; byArea[k] += joined[k]; }

  const cover = day.time.coverage.find(x => total.minutes <= x.upTo) || day.time.coverage[day.time.coverage.length - 1];
  total.quality += cover.quality;
  for (const k of ["quality", "welfare", "habitat"]) total[k] = clamp(round(total[k]));
  for (const k of ["carbon", "budget", "minutes", "risk"]) total[k] = round(total[k]);
  for (const k in byArea) byArea[k] = round(byArea[k]);
  return {
    totals: total, carbonByArea: byArea, fired, choices: c,
    power: { load: state.peak, capacity: S.capacity, kWh: round(kWh), litres: round(genLitres), hours: round(hours, 1), loads },
    boats: { crossings: cr.crossings, freightRuns, kg: round(kg), litres: round(boatLitres) },
    fuel: { total: round(allLitres), green: round(green) },
    food: { people, plates: round(plates) },
    coverage: { id: cover.id, label: cover.label, say: cover.say },
    moneyLeft: day.pot - total.budget, finished: total.minutes <= day.time.coverage[day.time.coverage.length - 1].upTo
  };
}

// The change one method makes, compared with the same day without that choice (the crew's habit).
export function preview(choices, taskId, methodId) {
  const before = resolve(choices), after = resolve({ ...choices, [taskId]: methodId }), d = {};
  for (const k in after.totals) d[k] = after.totals[k] - before.totals[k];
  d.power = round(after.power.load - before.power.load, 1);
  return { change: d, before, after, newEvents: after.fired.filter(x => !before.fired.includes(x)) };
}
// method.inDay: the change each method makes to a day where everything else is done by habit.
for (const id in TASKS) for (const m of TASKS[id].methods) m.inDay = preview(usualDay, id, m.id).change;

// The 0 to 100 position of a total between measures[k].poor and measures[k].good, for bars and points.
export function position(k, value) {
  const { good, poor } = measures[k];
  return clamp(round(100 * (value - poor) / (good - poor)));
}

export const reflection = {
  afterTrouble: ["What did you see just before that happened?", "Which earlier choice was this the result of?", "What would you do ten minutes sooner next time?"],
  afterSuccess: ["What made that work?", "Who else made it possible?", "Would it still work with half the time?"],
  debrief: [
    "Which choice today would you defend to a producer, and what would you say?",
    "Which choice cost something the carbon number does not show?",
    "What did filming on the island give the scene that a studio could not have given it? What did it cost?",
    "Where did a tool help, and who checked its work?",
    "Name one thing you will do differently on your next shoot. Who do you have to ask first?"
  ]
};

export const glossary = {
  "Anemometer": "A wind meter. The cups spin faster as the wind rises.",
  "Battery trailer": "A large battery on wheels. It can run a set quietly and be recharged by a generator, by panels or from the mains.",
  "Breaker": "A safety switch that cuts the power when too much is plugged in.",
  "Call sheet": "The day's plan, sent to everyone the night before: who is needed, where and when.",
  "Capacity": "The most power a supply can give at one moment, in kilowatts.",
  "Carbon point": "The game's own unit. One point stands for about one kilogram of CO2e on this invented shoot.",
  "Certificate (fuel)": "Paperwork that shows what a batch of fuel was made from.",
  "Clamp meter": "A meter that clips round a cable and shows how much power is flowing.",
  "CO2e": "Carbon dioxide equivalent. It puts different greenhouse gases on one scale.",
  "Digital extension": "Finishing a set or a view on a computer after filming.",
  "Dolly": "A platform on wheels that carries the camera along a track.",
  "Fill": "Light that softens the shadows made by the main light.",
  "Flat": "A light, reusable wall panel for sets.",
  "Gaffer": "The head of the lighting crew.",
  "Generator set": "An engine and a generator in one box, often called a set or a genny.",
  "Hybrid": "A battery and a small generator working together, so the engine runs less often.",
  "HVO": "Hydrotreated vegetable oil, a diesel made from oils and fats. Its benefit depends on where the oil came from.",
  "Idling": "An engine running with little or nothing connected to it.",
  "Kilowatt (kW)": "How fast power is being used at this moment.",
  "Kilowatt-hour (kWh)": "How much energy has been used. One kilowatt for one hour is one kilowatt-hour.",
  "Load": "Everything that is switched on, added together, in kilowatts.",
  "Proxy": "A small copy of a camera file, used for editing.",
  "Reflector": "A white or silver board that bounces light onto a subject.",
  "Squall": "A short, sudden storm with strong wind.",
  "Strike": "Taking the set down after filming.",
  "Tungsten": "A lamp with a hot metal filament. It gives a warm colour and a lot of heat."
};

// ------------------------------------------------------------------ checks
export function check() {
  const problems = [], bad = s => problems.push(s);
  const KEYS = ["carbon", "budget", "minutes", "power", "quality", "welfare", "habitat", "risk"];
  const ids = ["transport", "power", "lighting", "camera", "set", "catering", "weather", "data"];
  if (areas.map(a => a.id).join() !== ids.join()) bad("Area ids do not match the plan.");
  let methods = 0, core = 0;
  for (const a of areas) {
    if (!crew[a.crew] || !a.need || !a.hello || !a.name) bad(a.id + ": area text missing.");
    if (a.tasks.length < 2 || a.tasks.length > 4) bad(a.id + ": needs 2 to 4 tasks.");
    if (!a.tasks.some(t => t.core)) bad(a.id + ": no core task.");
    for (const t of a.tasks) {
      if (t.core) core++;
      for (const k of ["title", "by", "where", "act", "steps", "objects", "meter", "values", "usual", "before", "during", "ask"]) if (!t[k] || t[k].length === 0) bad(t.id + ": no " + k + ".");
      if (!t.methods.some(m => m.id === t.usual)) bad(t.id + ": usual method not found.");
      if (t.methods.length < 3 || t.methods.length > 5) bad(t.id + ": needs 3 to 5 methods.");
      for (const m of t.methods) {
        methods++;
        for (const k of ["name", "how", "after", "note", "effects"]) if (!m[k]) bad(t.id + "/" + m.id + ": no " + k + ".");
        for (const k of KEYS) if (!Number.isFinite(m.effects[k])) bad(t.id + "/" + m.id + ": effect " + k + " is not a number.");
        if (!m.done || !t.objects.includes(m.done.object)) bad(t.id + "/" + m.id + ": its object is not in the task's list.");
        for (const s of m.src || []) if (!sources[s]) bad(t.id + "/" + m.id + ": unknown source " + s + ".");
        if (m.basis === "sourced ratio" && !(m.src || []).length) bad(t.id + "/" + m.id + ": says sourced but names no source.");
        if (m.ai && !m.aiNote) bad(t.id + "/" + m.id + ": a tool with no stated cost.");
        if (m.effects.power && !m.adds.hours) bad(t.id + "/" + m.id + ": draws power but has no hours.");
      }
      // now: what the method costs at the moment it is chosen. day: what it does to a whole day done by habit.
      const good = k => (["quality", "welfare", "habitat"].includes(k) ? 1 : -1);
      const beats = (x, y) => KEYS.every(k => good(k) * x[k] >= good(k) * y[k]) && KEYS.some(k => x[k] !== y[k]);
      for (const m of t.methods) {
        const rivals = t.methods.filter(n => n !== m);
        if (rivals.every(n => beats(m.inDay, n.inDay)) || rivals.every(n => beats(m.effects, n.effects))) bad(t.id + ": " + m.id + " wins on every measure.");
        for (const n of rivals) if (beats(m.inDay, n.inDay) && beats(m.effects, n.effects)) bad(t.id + ": " + n.id + " has nothing to offer beside " + m.id + ".");
      }
    }
  }
  for (const l of links) {
    for (const f of l.from) if (!TASKS[f]) bad(l.id + ": unknown task " + f + ".");
    if (!ids.includes(l.to)) bad(l.id + ": unknown area.");
    if (l.kind === "event" && (!l.when || !l.effects || !l.see || !l.say || !l.note || !crew[l.who] || !l.at)) bad(l.id + ": event is incomplete.");
    if (l.kind === "sum" && !l.says) bad(l.id + ": sum has no explanation.");
  }
  for (const id of ids) if (!links.some(l => l.to === id || l.from.some(f => TASKS[f] && TASKS[f].area === id))) bad(id + ": not linked to any other area.");
  for (const k in sources) for (const f of ["title", "by", "url", "says", "doesNotSay", "usedFor"]) if (!sources[k][f]) bad("Source " + k + ": no " + f + ".");
  // The slowest day possible still has to finish. Start from the slowest method everywhere, then from each task's
  // methods in turn, and keep changing single choices for as long as the day gets longer.
  let slowest = 0;
  const minutes = c => resolve(c).totals.minutes, list = Object.values(TASKS);
  const start = Object.fromEntries(list.map(t => [t.id, t.methods.reduce((a, b) => (b.effects.minutes > a.effects.minutes ? b : a)).id]));
  for (const t0 of list) for (const m0 of t0.methods) {
    let c = { ...start, [t0.id]: m0.id }, n = minutes(c), moved = true;
    while (moved) {
      moved = false;
      for (const t of list) for (const m of t.methods) { const d = { ...c, [t.id]: m.id }, k = minutes(d); if (k > n) { c = d; n = k; moved = true; } }
    }
    slowest = Math.max(slowest, n);
  }
  const limit = day.time.total - day.time.shooting - day.time.lunch + 70; // the five-shot version saves 70 minutes
  if (day.time.coverage[2].upTo !== limit) bad("Coverage limit and day length disagree.");
  if (slowest > limit) bad("The slowest day needs " + slowest + " minutes and there are only " + limit + ".");
  return { ok: problems.length === 0, problems, stats: { areas: areas.length, tasks: Object.keys(TASKS).length, core, methods, events: links.filter(l => l.kind === "event").length, slowestDay: slowest, minutesAvailable: limit } };
}
