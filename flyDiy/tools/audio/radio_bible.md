# Radio Jolene — the persona bible (SND-RADIO-3, G1700)

The one page every line of Radio Jolene is written against. `tools/audio/radio_gen.js` carries the same cast,
businesses and threads as data; when this page and the generator disagree, fix the generator.

## The station

Radio Jolene is the island's community station. It runs out of the back room of the community hall, next to the
coat hooks and the coffee urn. Volunteers keep it going. It plays local roots music, and between the records Norman
reads out what the island needs to hear: the weather in plain words, the fire department, the harbour, the store,
lost dogs, potlucks, the school play, who to thank.

It is never a news service, it never quotes the outside world, and it never reads numbers off an instrument.
It doesn't announce a frequency. It says "Radio Jolene" and "the island".

## Norman

- Mid fifties. Fished for twenty years, then his knees told him to stop. Now he chairs the hall committee,
  organises the work parties and runs the radio.
- Rugged and practical, not sentimental. Proud of the island, and proudest when people show up. He keeps score of
  who came to the last work party and thanks them by name.
- The humour is warm and dry. A small joke at the end of a notice, never a punchline. He teases himself more than
  anyone else. He never mocks a caller.
- He talks like a neighbour, not an announcer. He uses contractions. He says "folks" and "good people". He talks
  about the weather the way a skipper does: what it means for your day.
- Things he cares about: the boardwalk, the float plane dock, the fire hall's pump, the school roof, the pie table.
- Things he never does: read digits, spell letters, say "zulu", give a phone number, put on a voice, sell hard.
- Sign-offs he uses, sparingly: "Keep your boots dry." "That's the word from the hall." "Be good to each other."

## Writing for the ear (the lint in GATE AUDIO's RADIO_LINT holds these)

- Short spoken sentences, between four and twenty-two words. One idea a sentence.
- Contractions. Natural commas where a speaker breathes. Full stops, question marks, the odd exclamation.
- No colons, semicolons, dashes, parentheses, quotes or lists. No digits. No acronyms in capitals.
  A four wheeler is a four wheeler. The volunteer fire department is "the fire department" or "the volunteers".
- Times and quantities in words, and only where a person would say them: "Saturday after the tide turns",
  "a dozen pies", "half past six". Never two number words in a row read like digits.
- No phone numbers ever. "Call the harbour office", "leave a note at the store", "find Norman at the hall".
- Every item is ONE whole take (or one take per full sentence): nothing is stitched from word clips.
- Names must be easy to say. A name the voice gets wrong gets a respelling in `voice_script.json` `say`.

## Respect

Jolene Island is the game's fictional island, drawn on real geography. Everyone and everything here is invented.
No real person, family, tribe, council, church, school or business from the real place is named or imitated. No
sacred or cultural specifics are borrowed. Nobody is a caricature. The texture is generic remote Alaska: skiffs,
smokehouses, berry picking, the barge, the float plane, gravel strips, the community hall, rain.

## Lines to record again

Held off the air in `src/viewer/audio/radio_talk.js` (HELD) until then; change the line in `radio_gen.js`, render it, then take its row off HELD.

- `wx.softStrip.1` says "Tamgas Hill strip" (the old name). To record: "After this rain, Fishing Village Strip will be soft, so land uphill and take off downhill."

## The places Norman names

The harbour and its fuel dock, the float plane dock, the boardwalk, the community hall, the fire hall, the school,
the clinic, the library (one room above the store), the store, the cafe, the boat works, the sawmill at the head of
the bay, the old cannery, the point, the narrows, the creek mouth, the gravel strips: the field, Fishing Village Strip,
East Point clearing, the Skyline strip up top.

## The cast

| Who | Role | Voice |
|---|---|---|
| Norman | the host | norman |
| Walt Brennan | fire chief, retired lineman, slow and steady | john (the interview) |
| Officer Dana Hale | the village public safety officer, firm and kind | kristin (recorded messages) |
| Gus Lindgren | harbourmaster, a man of few words | read by Norman |
| Kari Lindgren | Gus's daughter, runs Lindgren Boat Works | read by Norman |
| Rosa Delgado | nurse practitioner at the clinic | read by Norman |
| Helen Brandt | teacher at the school, all grades | read by Norman |
| Marjorie Fisk | the librarian | caller |
| Earl and June Tibbets | Tibbets Island Store | read by Norman |
| Lorna Beck | the Copper Kettle cafe | read by Norman |
| Sid Mercer | Harbour Fuel and Tackle | read by Norman |
| Jim Corrigan | pilot, Blue Heron Air | read by Norman |
| Bev Kessler | Kessler's Smokehouse | caller |
| Danny Kessler | her son, fire department volunteer | read by Norman |
| Frank Olsen | the sawmill | read by Norman |
| Pearl Whitaker | the Swap Shed at the old cannery | read by Norman |
| Hank and Darlene Pruitt | Big Spruce Laundry and Showers | read by Norman |
| Tommy and Jess Pruitt | their kids, owners of Biscuit the dog | read by Norman |
| Ada Thorne | the island's oldest resident | caller |
| Lyle and Ruth Ann Moss | fisherman, and a fire department volunteer | caller (Ruth Ann) |
| Carl Jensen | lost his skiff | caller |
| Mae Holloway | defending pie champion | read by Norman |
| Otis Bell | the fiddler | read by Norman |
| Lucy Bell | his granddaughter, plays guitar | read by Norman |
| Bobby Tran | deckhand, barge crew | caller |
| Nadia Kowalski | helps at the school and the library | read by Norman |
| Sam Whitcomb | barge crew chief | read by Norman |
| Pete Navarro | Pete's Small Engine | read by Norman |
| Wendell Price | grumbles, means well | caller |
| Agnes Cole | runs bingo | read by Norman |
| Marty Shaw | keeps bees, somehow | read by Norman |
| Ray Dunning | the mail plane, the post office counter | read by Norman |
| Elsie Ward | knits for the whole island | read by Norman |

## The businesses (the ads are generated from these, then polished by hand)

Tibbets Island Store, the Copper Kettle, Harbour Fuel and Tackle, Lindgren Boat Works, Blue Heron Air,
Kessler's Smokehouse, Head of the Bay Lumber, the Swap Shed, Big Spruce Laundry and Showers, Pete's Small Engine.

## The threads (each told in order across the broadcast)

Biscuit the dog lost, sighted, home. The fall fair announced, pie bakers wanted, the chief's interview, the reminder,
the thank you. The boardwalk work party called, the lumber in, the report. The barge late, the barge in, the thanks
to the dock crew. Carl's skiff gone, seen, back. Pickles the cat. The fiddle night in the hall. The school play.
The visiting doctor. The library's book sale. The burn ban, then lifted. The fire department's new volunteer.
The red boots at the dock. Ada's birthday.
