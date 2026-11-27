// ===== Game data: quiz, achievements, clients, business, cosmetics =====

// General electrical knowledge (simplified game rules). q, options, answer index, short why.
export const QUIZ = [
  ['What is the normal house voltage in the Philippines?', ['110 V', '230 V', '400 V', '12 V'], 1, 'Homes get about 230 V AC at 60 Hz.'],
  ['Ohm\'s law: Current (A) = ?', ['Volts × Ohms', 'Volts ÷ Ohms', 'Watts × Volts', 'Ohms ÷ Volts'], 1, 'I = V / R.'],
  ['Power (W) = ?', ['Volts × Amps', 'Volts ÷ Amps', 'Amps ÷ Volts', 'Ohms × Volts'], 0, 'P = V × I.'],
  ['A 2300 W kettle on 230 V draws about…', ['1 A', '10 A', '23 A', '100 A'], 1, '2300 ÷ 230 = 10 A.'],
  ['Solar panels wired in SERIES add up their…', ['Current', 'Voltage', 'Resistance', 'Watts per panel'], 1, 'Series adds voltage; current stays the same.'],
  ['Solar panels wired in PARALLEL add up their…', ['Voltage', 'Current', 'Frequency', 'Polarity'], 1, 'Parallel adds current; voltage stays the same.'],
  ['Four 12.8 V batteries in series make…', ['12.8 V', '25.6 V', '51.2 V', '102.4 V'], 2, '4 × 12.8 = 51.2 V (a "48 V" bank).'],
  ['What does a circuit breaker protect first?', ['The appliance', 'The wire', 'The meter', 'The light bulb'], 1, 'Breakers protect the wire from overheating.'],
  ['A thin wire on a big breaker can…', ['Save money safely', 'Overheat and melt before the breaker trips', 'Make lights brighter', 'Lower the bill'], 1, 'The breaker must match the wire size.'],
  ['Which wire should a light switch cut?', ['Neutral', 'Ground', 'Line (live)', 'Any wire'], 2, 'Switch the Line so the light is dead when off.'],
  ['What is the ground (PE) wire for?', ['Carry normal current', 'Give fault current a safe path so the breaker trips', 'Make the circuit faster', 'Save power'], 1, 'Ground protects people from a live metal case.'],
  ['Common rule: keep a continuous load under what % of the breaker rating?', ['50%', '80%', '100%', '125%'], 1, '80% for continuous loads.'],
  ['Solar panel Voc goes UP when it is…', ['Hot', 'Cold', 'Cloudy', 'Night'], 1, 'Cold panels make more voltage — check max Voc on cold mornings.'],
  ['Why do we use a PV DC isolator?', ['To make more power', 'To safely switch off the solar before work', 'To charge the battery', 'To measure amps'], 1, 'DC from panels is live whenever the sun is up.'],
  ['DC arcs are dangerous because…', ['They are cold', 'They don\'t stop by themselves like AC', 'They are quiet', 'They only happen at night'], 1, 'DC has no zero-crossing, so an arc keeps burning.'],
  ['Backfeed means…', ['Feeding the pets', 'Inverter/generator power going into the utility lines', 'Battery charging', 'Too many outlets'], 1, 'It can kill linemen working on "dead" lines.'],
  ['A voltage tester pen can detect…', ['AC and DC', 'Only live AC', 'Only DC', 'Amps'], 1, 'Most non-contact pens only see AC. Use a multimeter for DC.'],
  ['A clamp meter measures…', ['Volts', 'Ohms', 'Amps without cutting the wire', 'Temperature'], 2, 'It reads the magnetic field around one wire.'],
  ['Loose terminal screws can cause…', ['Nothing', 'Heat, sparks and fire', 'Lower bills', 'Higher voltage'], 1, 'Loose joints have resistance → heat.'],
  ['What does an SPD protect against?', ['Overloads', 'Voltage surges like lightning', 'Low battery', 'Theft'], 1, 'Surge Protective Device clamps voltage spikes.'],
  ['kWh measures…', ['Power', 'Energy', 'Voltage', 'Current'], 1, 'kWh = energy (power × time). That\'s what you pay for.'],
  ['A 150 W fridge running 24 hours uses…', ['0.15 kWh', '1.5 kWh', '3.6 kWh', '36 kWh'], 2, '150 W × 24 h = 3600 Wh = 3.6 kWh.'],
  ['MPPT in an inverter does what?', ['Measures pressure', 'Finds the best voltage to get max solar power', 'Turns off at night', 'Adds batteries'], 1, 'Maximum Power Point Tracking.'],
  ['Before working on a circuit you should…', ['Work fast', 'Turn it OFF and test it is dead', 'Wear rubber slippers only', 'Ask the neighbor'], 1, 'Lockout, then test before you touch.'],
  ['Battery + touching battery − directly is…', ['A short circuit — fire risk!', 'Normal charging', 'Grounding', 'Fine for a second'], 0, 'Batteries can push hundreds of amps.'],
  ['Why use thick cables between battery and inverter?', ['Looks nice', 'Battery current is very high (100 A+)', 'Lower voltage', 'Required for AC'], 1, '5 kW ÷ 48 V ≈ 104 A.'],
  ['Mixing strings of different lengths in parallel causes…', ['More power', 'Power loss / mismatch', 'Higher voltage', 'Nothing'], 1, 'Parallel strings should be equal length.'],
  ['In IEC colors (used in this game), brown is…', ['Neutral', 'Ground', 'Line', 'DC −'], 2, 'Brown = L, blue = N, green/yellow = PE.'],
  ['Green/yellow wire is always…', ['Line', 'Neutral', 'Ground (PE)', 'DC +'], 2, 'Never use green/yellow for anything but ground.'],
  ['A short circuit happens when…', ['L touches N or ground with no load', 'A light is on', 'The battery is full', 'The fan is slow'], 0, 'Huge current flows — the breaker must trip.'],
  ['Inverter rated 5000 W running 6000 W of loads will…', ['Work fine', 'Shut down (overload)', 'Charge faster', 'Make more solar'], 1, 'Never exceed the inverter rating.'],
  ['Which uses MORE power?', ['LED bulb 12 W', 'Electric fan 60 W', 'Shower heater 4500 W', 'Laptop 65 W'], 2, 'Heaters are the big energy users.'],
  ['Net metering lets you…', ['Steal power', 'Sell extra solar back to the utility', 'Avoid grounding', 'Use DC at home'], 1, 'Extra solar exported earns credits (rules vary).'],
  ['What happens to solar output when it is cloudy?', ['Goes up', 'Goes down', 'Stays the same', 'Panels turn off forever'], 1, 'Less sunlight = less power.'],
  ['Battery SOC means…', ['State of charge (% full)', 'Speed of current', 'Size of cable', 'Sun on cell'], 0, 'How full the battery is.'],
  ['Why do aircons get a dedicated circuit?', ['They like being alone', 'Big load — avoids overloading shared circuits', 'For WiFi', 'Required for DC'], 1, 'Large loads get their own breaker.'],
  ['Hybrid inverter AC IN should connect to…', ['The utility grid', 'The house loads', 'The batteries', 'The panels'], 0, 'Grid → AC IN; AC OUT → house.'],
  ['Max inverter Voc 500 V. Panel Voc 49.6 V (cold ≈ +8%). Max panels in series?', ['8', '9', '10', '12'], 1, '9 × 49.6 × 1.08 ≈ 482 V. 10 would be ≈ 536 V — boom!'],
  ['Insulated gloves are…', ['Fashion', 'Extra protection — still switch the power off', 'A replacement for turning off breakers', 'For cold days'], 1, 'PPE is the last line of defense.'],
  ['A breaker that trips again right after reset usually means…', ['Bad luck', 'A real fault: short or overload', 'It needs oil', 'It is new'], 1, 'Find the fault before resetting again.'],
];

export const CLIENTS = [
  ['Aling Nena', '👵'], ['Mang Tonyo', '👴'], ['Ate Joy', '👩'], ['Kuya Ben', '👨'], ['Lola Pacing', '👵'], ['Tita Marites', '👩‍🦱'],
  ['Mang Kanor', '🧔'], ['Ma\'am Liza', '👩‍🏫'], ['Sir Ramon', '🧑‍💼'], ['Kap. Dante', '👨‍⚖️'], ['Farmer Jun', '👨‍🌾'], ['Aling Rosa', '👩‍🍳'],
];
export const TIERS = [
  { name: 'Home owner', icon: '🏠', mult: 1, rep: 0, lic: 0 },
  { name: 'Sari-sari store', icon: '🏪', mult: 1.3, rep: 15, lic: 1 },
  { name: 'Farm', icon: '🌾', mult: 1.6, rep: 35, lic: 1 },
  { name: 'School', icon: '🏫', mult: 2.0, rep: 60, lic: 2 },
  { name: 'Beach resort', icon: '🏖️', mult: 2.6, rep: 90, lic: 3 },
];
export const REVIEWS = {
  5: ['Super galing! Clean work, everything works. 10/10 will hire again!', 'Fast, safe and neat. Ang husay!', 'Our bill went down and the wiring is beautiful. Salamat!'],
  4: ['Good job, a bit slow but very neat.', 'Everything works. Recommended!', 'Maayos ang trabaho. Thank you!'],
  3: ['Okay lang. Works, but there were some sparks…', 'Job done, but I was nervous for a while.', 'Medyo mahal yung materials, pero okay.'],
  2: ['There was a loud BANG. My cat is still hiding.', 'It works now… after a small fire.', 'Hmm. I smelled burning wire.'],
  1: ['WHY IS MY INVERTER ON FIRE?!', 'Never again. My aircon exploded.', 'The whole barangay heard the explosion.'],
};
export const LICENSES = ['No license', '🪪 Electrician License I', '🪪 Electrician License II', '🏅 Master Electrician'];

export const BIZ = [
  { id: 'apprentice', icon: '🧑‍🔧', name: 'Apprentice', price: 15000, perHr: 400, max: 3, desc: 'Does small house calls while you\'re away.' },
  { id: 'helper', icon: '👷', name: 'Licensed Helper', price: 50000, perHr: 1500, max: 2, desc: 'Handles bigger jobs. Needs Electrician License I.', lic: 1 },
  { id: 'showroom', icon: '🏬', name: 'Solar Showroom', price: 120000, perHr: 4000, max: 1, desc: 'Customers walk in and buy systems. Needs License II.', lic: 2 },
];

export const COSMETICS = {
  skin: [['red', 'Classic Red', 0, 0xd62828], ['blue', 'Pro Blue', 1000, 0x1f6feb], ['black', 'Stealth Black', 1500, 0x222222], ['neon', 'Neon Green', 5000, 0x39ff14], ['gold', '24K Gold', 8000, 0xd4af37]],
  van: [['white', 'White', 0, 0xf2f2f2], ['red', 'Red', 2000, 0xc0392b], ['blue', 'Blue', 2000, 0x1f5fbf], ['black', 'Black', 3000, 0x1b1b1b], ['flag', 'Pinoy Pride (blue/red/yellow)', 6000, 0x0038a8]],
};

// achievements: id, icon, name, desc, reward, test(career)
export const ACH = [
  ['first', '🎉', 'First Paycheck', 'Finish your first job.', 500, c => c.jobs >= 1],
  ['jobs10', '🔟', 'Busy Bee', 'Finish 10 jobs.', 3000, c => c.jobs >= 10],
  ['jobs50', '🐝', 'Workaholic', 'Finish 50 jobs.', 20000, c => c.jobs >= 50],
  ['solar1', '☀️', 'Here Comes the Sun', 'Finish a solar job.', 1500, c => (c.cnt.solar || 0) >= 1],
  ['nozap5', '🧘', 'Never Zapped', '5 jobs in a row with perfect safety.', 5000, c => (c.bestStreak || 0) >= 5],
  ['streak10', '🔥', 'On Fire (the good kind)', '10-job perfect streak.', 15000, c => (c.bestStreak || 0) >= 10],
  ['boom1', '💥', 'Oops', 'Blow up your first inverter.', 100, c => (c.cnt.boom || 0) >= 1],
  ['boom10', '🧨', 'Blew Up 10 Inverters', 'You really like explosions.', 1000, c => (c.cnt.boom || 0) >= 10],
  ['zap10', '⚡', 'Human Battery', 'Get zapped 10 times. Please wear gloves.', 500, c => (c.cnt.zap || 0) >= 10],
  ['rich100', '💰', 'Six Digits', 'Earn ₱100,000 total.', 5000, c => c.earned >= 100000],
  ['rich500', '🤑', 'Solar Tycoon', 'Earn ₱500,000 total.', 25000, c => c.earned >= 500000],
  ['tools', '🧰', 'Fully Equipped', 'Own every tool.', 5000, c => c.allTools],
  ['fix5', '🕵️', 'Detective', 'Pass 5 fix-it inspections.', 5000, c => (c.cnt.fixit || 0) >= 5],
  ['storm', '🌀', 'Storm Chaser', 'Fix a house after a typhoon.', 3000, c => (c.cnt.storm || 0) >= 1],
  ['spd', '🛡️', 'Lightning Shield', 'Have your SPD stop a lightning strike.', 3000, c => (c.cnt.spdSave || 0) >= 1],
  ['daily3', '📅', 'Daily Grinder', 'Finish 3 daily challenges.', 4000, c => Object.keys(c.daily || {}).length >= 3],
  ['quiz10', '🧠', 'Bookworm', 'Answer 10 different quiz questions right.', 2000, c => Object.keys(c.quiz.correct || {}).length >= 10],
  ['quizall', '🎓', 'Walking Codebook', 'Answer every quiz question right.', 10000, c => Object.keys(c.quiz.correct || {}).length >= QUIZ.length],
  ['lic1', '🪪', 'Licensed!', 'Pass License Exam I.', 3000, c => c.license >= 1],
  ['lic3', '🏅', 'Master Electrician', 'Pass all 3 license exams.', 30000, c => c.license >= 3],
  ['hire', '🤝', 'Boss Mode', 'Hire your first worker.', 2000, c => Object.values(c.biz.staff || {}).some(n => n > 0)],
  ['home', '🏡', 'Practice What You Preach', 'Your own house: a day with < 1 kWh from the grid.', 8000, c => (c.cnt.homeZero || 0) >= 1],
  ['fast', '⏱️', 'Speedrunner', 'Finish a timed job in under half the time.', 3000, c => (c.cnt.fast || 0) >= 1],
  ['resort', '🏖️', 'Resort Contractor', 'Finish a beach resort job.', 10000, c => (c.cnt.tier4 || 0) >= 1],
];
