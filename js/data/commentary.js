// The broadcast script. Buck Hollister calls it, Ricky "The Mouth" Malone roots for the bad guys.
// [speaker, caption, optional spoken spelling]. Tags are picked by js/tv/commentary.js.
// Voices are generated from this file by tools/make_voices.py.
import { ROSTER } from './roster.js';
const B = 'buck', M = 'mouth', R = 'ring', F = 'ref';
export const SCRIPT = {
  ui_title: [[R, 'Supa! Pro! Wrestling!', 'Soopah! Pro! Wrestling!']],
  ui_select: [[R, 'Choose your wrestler!']],
  ui_vs: [[R, 'Versus!']],
  ui_continue: [[R, 'Continue?']],
  ui_over: [[R, 'Game over.']],
  show_open: [[B, 'Welcome to Supa Pro Wrestling! Buck Hollister here with Ricky the Mouth Malone, and this place is electric!', 'Welcome to Soopah Pro Wrestling! Buck Hollister here with Ricky the Mouth Malone, and this place is electric!'], [B, 'We are live, and we are sold out! Ricky, can you feel it?'], [M, "Biggest crowd ever, Buck, and they're all here to see me!"]],
  one_fall: [[R, 'The following contest is scheduled for one fall!'], [R, 'The following contest is for the Supa Pro World Championship!', 'The following contest is, for the Soopah Pro, World Championship!']],
  bell: [[B, "There's the bell, and we are underway!"], [B, 'Here we go!'], [M, "Somebody's going home in pieces, Buck!"], [B, 'Ring the bell! It is on!']],
  lockup: [[B, 'Collar and elbow tie-up!'], [B, 'They lock up!'], [B, 'Test of strength in the middle!'], [M, "Watch the hands, Buck. It's all timing!"], [B, 'Who wants it more?']],
  perfect: [[B, 'Perfect timing!'], [B, 'Could not have timed that any better!'], [M, 'Right on the button!']],
  stalemate: [[B, 'Neither one gives an inch!'], [B, 'They break the hold!'], [M, 'Are they wrestling or dancing?']],
  light: [[B, 'Quick takedown!'], [B, 'Nicely done!'], [B, 'Down to the canvas!'], [M, 'Textbook!'], [B, 'Good technique there!']],
  heavy: [[B, 'Oh my! What a move!'], [B, 'The ring is still shaking!'], [B, 'Right through the canvas!'], [M, "I felt that one in my wallet!"], [B, 'That could have broken bones!'], [B, 'Good night, nurse!'], [M, 'Somebody call his mother!']],
  again: [[M, 'Again? Get a new move, pal!'], [B, 'Back to the same well, and they saw it coming!'], [M, 'I have seen this one, Buck!']],
  mv_bodyslam: [[B, 'Big body slam!']], mv_armdrag: [[B, 'Beautiful arm drag!']], mv_hiptoss: [[B, 'Hip toss! Up and over!']], mv_kneelift: [[B, 'Knees to the midsection!']], mv_headbutt: [[B, 'Headbutt! Right between the eyes!']],
  mv_suplex: [[B, 'Up, up, and over! Vertical suplex!', 'Up, up, and over! Vertical soo-plex!']], mv_backbreaker: [[B, 'Backbreaker across the knee!']], mv_powerbomb: [[B, 'Powerbomb! Folded in half!', 'Power bomb! Folded in half!']], mv_piledriver: [[B, 'Piledriver! Straight down on the head!', 'Pile driver! Straight down on the head!']], mv_ddt: [[B, 'D.D.T.! Planted!', 'D, D, T! Planted!']], mv_germansuplex: [[B, 'German suplex, with the bridge!', 'German soo-plex, with the bridge!']], mv_powerslam: [[B, 'Powerslam! What strength!', 'Power slam! What strength!']], mv_chokeslam: [[B, 'Chokeslam! From way up high!', 'Choke slam! From way up high!']], mv_airplane: [[B, 'Round and round they go!']], mv_gorillapress: [[B, 'Pressed overhead like a barbell!']], mv_cutter: [[B, 'Cutter! Out of nowhere!']],
  mv_backdrop: [[B, 'Back body drop! All the way to the lights!']], mv_whip: [[B, 'Into the ropes!'], [B, 'Irish whip!']],
  finisher: [[B, "That's it! That's the one!"], [B, 'It is over! It has got to be over!'], [M, 'Turn off the lights, Buck, the party is over!'], [B, 'Somebody stop this match!']],
  supa: [[B, 'SUPA MODE! On fire!', 'Soopah mode! On fire!'], [B, 'Momentum has completely shifted!'], [B, 'Listen to this crowd! Unstoppable!'], [M, 'Run! Run for your life!']],
  streak: [[B, 'This is all one-way traffic!'], [B, 'The momentum is building!'], [M, 'This is a mugging, Buck!'], [B, 'Not a single answer from the other side!']],
  broken: [[B, 'And just like that, the momentum is gone!'], [B, 'There is the answer!'], [M, 'So much for that hot streak!']],
  reversal: [[B, 'Reversed!'], [B, 'What a counter!'], [B, 'Had it scouted!'], [M, "Oh, that's embarrassing!"]],
  strike: [[B, 'Right on the jaw!'], [B, 'What a shot!'], [M, 'I heard that from here!'], [B, 'Big right hand!']],
  running: [[B, 'Nearly took the head off!'], [B, 'Like a freight train!']],
  groggy: [[B, 'Out on their feet!'], [M, 'Hello? Anybody home?'], [B, 'Rocked! Seeing stars!']],
  climb: [[B, 'Going up top!'], [M, 'Oh, I do not like heights!'], [B, 'High risk territory!']],
  dive: [[B, 'From the top rope!'], [B, 'Look out below!'], [B, 'What impact!']],
  crash: [[B, 'Nobody home!'], [M, 'Splat! That was beautiful!'], [B, 'Crashed and burned!']],
  taunt: [[B, 'Playing to the crowd!'], [M, "That's how you do it! Style!"], [M, 'Less talking, more hurting!']],
  wind: [[B, 'Wait a minute! Getting back up!'], [B, 'Where is this coming from? Second wind!'], [M, 'Stay down, you idiot!']],
  pin: [[B, 'Here is the cover!'], [B, 'Hooks the leg!'], [M, 'Count faster, ref!']],
  kick1: [[B, 'Kicked out! Not yet!'], [B, 'Gonna take more than that!']],
  kick2: [[B, 'No! Two and nine tenths!'], [B, 'How did they kick out of that?'], [M, "That was three! That was three!"], [B, 'So close! I thought we had it!'], [M, 'Get your eyes checked, ref!']],
  low: [[B, 'Running on empty now!'], [M, "One more big one ought to do it."]],
  three: [[B, 'One, two, three! It is all over!'], [B, 'Got the three count! What a match!'], [M, "I need a drink after that one, Buck."]],
  champ: [[R, 'And, the new, Supa Pro World Champion!', 'And, the new, Soopah Pro, World Champion!'], [B, 'We have a new champion! The place has come unglued!']],
  replay: [[B, "Let's take another look at that!"], [M, 'Oh, roll that back! I love it!'], [B, 'Watch this, right here!']],
  over: [[B, 'Over the top rope and down to the floor!'], [B, 'Out of the ring! What a fall!'], [M, 'That is a long way down, Buck!'], [B, 'Sent clean over the top!']],
  outside: [[B, 'Taking it outside!'], [B, 'We are spilling out to the floor!'], [M, "Get back in there, they can't pay you from the parking lot!"]],
  slowref: [[M, "Any day now, ref! Start counting!"], [B, 'The referee is in no hurry to start this count!'], [M, 'Somebody wake up the referee!'], [B, 'Still no count from the official!']],
  latecount: [[B, 'Better get back in there! Running out of time!'], [B, 'The count is getting high!'], [M, 'Leave them out there, ref! Count faster!']],
  beatcount: [[B, 'Just beat the count!'], [B, 'Back in with no time to spare!'], [M, 'Oh, come on! That was twenty!']],
  table: [[B, 'Through the table! Right through our table!'], [B, 'The announce table is in pieces!'], [M, 'My notes! My headset! My lunch!']],
  steel: [[B, 'Wait a minute, they have got the steel steps!'], [M, 'Put those down! Actually, no, do not!']],
  steelhit: [[B, 'The steel steps! Right on target!'], [B, 'You could hear that in the back row!'], [M, 'That is going to leave a dent, and not in the steps!']],
  smash: [[B, 'Right into the steel! Oh my!'], [B, 'There is nothing soft out there!'], [M, 'I felt that from my seat, Buck!']],
  countout: [[B, 'Counted out! It is over!'], [M, 'Twenty! Ring the bell! That counts!'], [B, 'Did not make it back in time!']],
  doublecount: [[B, 'They are both counted out! Nobody wins this one!'], [M, 'Nobody wins? I want my money back!']],
  oc: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'].map((n) => [F, n + '!']),
  count1: [[F, 'One!']], count2: [[F, 'Two!']], count3: [[F, 'Three!']], twoonly: [[F, 'Two count! Only two!']],
};
for (const w of ROSTER) {
  const say = { gideon: 'Gorgeous Giddian Gold', cometa: 'El Cometa', arashi: 'Kaito Arashi', val: 'Val Halla' }[w.id];
  const nm = say || w.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); const wt = `${w.wt} pounds`;
  SCRIPT['ent_' + w.id] = [[R, `From ${w.from}, weighing ${wt}... ${w.name}!`, `From ${w.from}. Weighing in at ${wt}. ${nm}!`]];
  SCRIPT['win_' + w.id] = [[R, `Here is your winner... ${w.name}!`, `Here is your winner! ${nm}!`]];
  SCRIPT['fin_' + w.id] = [[B, `${w.moves.finisherName}!`, { graves: 'Six feet down! Six feet down!', cometa: 'Cola de Cometa! Cola de Cometa!', val: 'The Ragnarok Spin! Ragnarok!', dash: "That's a wrap! That is a wrap!" }[w.id] || `The ${w.moves.finisherName.toLowerCase().replace(/^the /, '')}! The ${w.moves.finisherName.toLowerCase().replace(/^the /, '')}!`]];
  SCRIPT['promo_' + w.id] = w.promo.map((t) => [w.id, t]);
  SCRIPT['name_' + w.id] = [[R, `${w.name}!`, `${nm}!`]];
}
export const SPEAKERS = { buck: 'BUCK HOLLISTER', mouth: 'RICKY "THE MOUTH" MALONE', ring: 'RING ANNOUNCER', ref: 'REFEREE' };
