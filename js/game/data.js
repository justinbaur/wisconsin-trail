// Static game data: professions, goods, route, and historical flavour text.
// Setting: spring–autumn 1837, one year after Wisconsin Territory was created.

export const YEAR = 1837;

export const PROFESSIONS = [
  {
    id: 'speculator', title: 'Land speculator from Boston', short: 'land speculator', money: 800, mult: 1,
    perk: 'Has plenty of money, but holds it in paper bank notes, which are risky in 1837.',
  },
  {
    id: 'blacksmith', title: 'Blacksmith from Ohio', short: 'blacksmith', money: 400, mult: 2,
    perk: 'Much more likely to repair a broken wagon part on the trail.',
  },
  {
    id: 'farmer', title: 'Farmer from Vermont', short: 'farmer', money: 250, mult: 3,
    perk: 'Knows livestock: oxen are less likely to sicken or stray.',
  },
];

export const START_MONTHS = [
  { m: 2, label: 'March', note: 'Mud, late snow, and ice on the rivers.' },
  { m: 3, label: 'April', note: 'Spring thaw. Rivers run high.' },
  { m: 4, label: 'May', note: 'Green prairies. Fine traveling weather.' },
  { m: 5, label: 'June', note: 'Warm, but the mosquitoes come out.' },
  { m: 6, label: 'July', note: 'Hot. The ague season in the marshes.' },
];

export const GOODS = [
  { id: 'oxen', name: 'Oxen', unit: 'yoke', price: 40, per: 2, note: 'Two oxen to a yoke. Two or three yoke is a good team.' },
  { id: 'food', name: 'Food', unit: 'pound', price: 0.10, per: 1, note: 'Flour, salt pork, beans, coffee. About 400 pounds for five people.' },
  { id: 'clothing', name: 'Clothing', unit: 'set', price: 4, per: 1, note: 'Wool coats and boots. Spring in the Territory is cold: two sets each.' },
  { id: 'shots', name: 'Powder and shot', unit: 'box', price: 2, per: 20, note: 'Each box holds powder and lead for 20 shots.' },
  { id: 'wheel', name: 'Wagon wheels', unit: 'wheel', price: 6, per: 1, note: 'Roads are stumps, ruts, and roots.' },
  { id: 'axle', name: 'Wagon axles', unit: 'axle', price: 6, per: 1, note: '' },
  { id: 'tongue', name: 'Wagon tongues', unit: 'tongue', price: 6, per: 1, note: '' },
  { id: 'quinine', name: 'Quinine', unit: 'bottle', price: 2, per: 1, note: 'Quinine comes from Peruvian bark. It is the remedy for the ague, and the marshes are full of ague.' },
];

export const PACES = ['', 'steady', 'strenuous', 'grueling'];
export const RATIONS = ['', 'filling', 'meager', 'bare bones'];

export const DEFAULT_NAMES = [
  'Ezra', 'Hannah', 'Josiah', 'Lydia', 'Samuel', 'Abigail', 'Nathaniel', 'Harriet', 'Eliza', 'Thomas',
  'Martha', 'Silas', 'Lucy', 'Amos', 'Prudence', 'Caleb', 'Mercy', 'Asa', 'Sarah', 'Levi',
];

// ---- Route ----
// `mile` is the trail distance from Chicago. `terrain` and `water` describe
// the stretch of trail leading TO the node. Rivers carry crossing data.
export const COMMON = [
  {
    id: 'chicago', name: 'Chicago', mile: 0, kind: 'town', store: 1.0, scene: 'chicago', terrain: 'prairie', water: 'lake',
    talk: [
      { who: 'Elias Thorne, a dry goods clerk', text: 'Four years ago this was a muddy village of a few hundred souls by the fort. This March they made Chicago a city. Four thousand people, and every one of them selling land to the other.' },
      { who: 'Mrs. Harriet Cole, keeper of a boardinghouse', text: 'Mind the mud on Lake Street, dear. Take the road north along the lake. Keep the water on your right and it\'s the surest way into the Territory.' },
      { who: 'An old soldier, formerly of Fort Dearborn', text: 'The army marched out of the fort last year. After the Potawatomi were made to sign away their lands in the treaty of \'33, most of their bands were sent west of the Mississippi. Not many went willingly.' },
    ],
  },
  {
    id: 'desplaines', name: 'Des Plaines River', mile: 12, kind: 'river', scene: 'river', terrain: 'prairie', water: 'river',
    river: { depth: 2.4, width: 160, ferry: 2, ferryName: 'a settler\'s flatboat ferry', guide: null },
    talk: [
      { who: 'The ferryman', text: 'The Des Plaines runs high in spring. After a hard rain I\'ve seen it spread half a mile over the prairie. Two dollars and I\'ll see you across dry.' },
      { who: 'A cattle drover', text: 'Watch your oxen at the crossings. An ox that panics in deep water will drown himself and drag your wagon down with him.' },
    ],
  },
  {
    id: 'littlefort', name: 'Little Fort', mile: 38, kind: 'landmark', scene: 'cabins', terrain: 'openings', water: 'lake',
    talk: [
      { who: 'Thomas Jenks, a settler', text: 'They call this place Little Fort, after an old French trading post. There\'s not much here yet, just a few cabins and a tavern on the bluff, but the whole lake is at our door.' },
      { who: 'A teamster hauling flour', text: 'North of here the road is hardly more than a track blazed through the trees. Watch for stumps. They\'ll break an axle quicker than you can say Jack Robinson.' },
      { who: 'Mrs. Abigail Hart', text: 'Folks back East think the Territory is all wolves and wilderness. It is! But the soil is black as gunpowder and four feet deep.' },
    ],
  },
  {
    id: 'southport', name: 'Southport', mile: 56, kind: 'town', store: 1.1, scene: 'port', terrain: 'prairie', water: 'lake',
    talk: [
      { who: 'A Yankee settler from New York', text: 'We came out with a whole company in \'35 and laid out a town where Pike Creek meets the lake. Some say it\'ll be a great port. We call it Southport now.' },
      { who: 'A tired young mother', text: 'The ague came through last summer. Shaking fits every other day, regular as a clock. Bring quinine if you can afford it.' },
      { who: 'The storekeeper', text: 'Buy what you need here. Prices only climb the farther north you go.' },
    ],
  },
  {
    id: 'root', name: 'Root River', mile: 70, kind: 'river', scene: 'river', terrain: 'forest', water: 'river',
    river: { depth: 2.8, width: 120, ferry: 0, guide: { by: 'A Potawatomi man', cost: { clothing: 1 } } },
    talk: [
      { who: 'A boy fishing from the bank', text: 'Pa says the Root River\'s full of pike and bass. I caught a walleye yesterday long as my arm!' },
      { who: 'A lake sailor', text: 'Racine, the town at the mouth there, takes its name from the French word for "root." Captain Knapp sailed in and founded it a few years back.' },
    ],
  },
  {
    id: 'milwaukeeriver', name: 'Milwaukee River', mile: 90, kind: 'river', scene: 'river', terrain: 'marsh', water: 'river',
    river: { depth: 4.6, width: 300, ferry: 3, ferryName: 'the town ferry', guide: null },
    talk: [
      { who: 'The ferryman', text: 'Two towns on two banks: Juneau\'s on the east, Kilbourn\'s on the west, and the two men can\'t abide each other. Neither will build a proper bridge, so I do a fine business.' },
    ],
  },
  {
    id: 'milwaukee', name: 'Milwaukee', mile: 92, kind: 'town', store: 1.15, scene: 'milwaukee', terrain: 'marsh', water: 'lake', fork: true,
    talk: [
      { who: 'A French-Canadian voyageur', text: 'When I first came, there was only Monsieur Juneau\'s trading post and the Menominee and Potawatomi villages. Now look: streets, hotels, and Yankees from New York everywhere.' },
      { who: 'A land agent with an empty office', text: 'Lots on the east side sold for a fortune last year. Now money is tight as a drum. Everybody holds paper and nobody has gold.' },
      { who: 'A teamster', text: 'Two roads go out from here. West to the Rock River country and Madison, the new capital, then on to the lead mines. Or north along the lake to Green Bay. The western road is better traveled. The lake road runs through thick woods.' },
    ],
  },
];

export const BRANCHES = {
  west: {
    label: 'West on the Territorial Road to Madison and the lead region',
    nodes: [
      {
        id: 'foxriver', name: 'Fox River at Prairieville', mile: 112, kind: 'river', scene: 'river', terrain: 'openings', water: 'river',
        river: { depth: 1.9, width: 100, ferry: 0, guide: null },
        talk: [
          { who: 'A settler at Prairieville', text: 'Finest prairie and oak openings you\'ll ever see. And the old mounds are all about. Some are shaped like birds and panthers, built by people who lived here long, long ago.' },
          { who: 'A surveyor', text: 'Government men are still running section lines out here. Every square mile is marked with a post and a blazed witness tree.' },
        ],
      },
      {
        id: 'rockriver', name: 'Rock River', mile: 146, kind: 'river', scene: 'river', terrain: 'openings', water: 'river',
        river: { depth: 3.6, width: 260, ferry: 3, ferryName: 'a ferry at Johnson\'s Rapids', guide: { by: 'A Ho-Chunk guide', cost: { clothing: 2 } } },
        talk: [
          { who: 'A settler at Johnson\'s Rapids', text: 'Timothy Johnson came last year and claimed the land by the rapids. He says one day there\'ll be mills along this whole river.' },
          { who: 'An old militiaman', text: 'Black Hawk\'s people fled up this river in \'32 with the army behind them. Families and children. It ended in a slaughter at the Bad Axe, on the Mississippi. I don\'t speak much of it.' },
        ],
      },
      {
        id: 'madison', name: 'Madison', mile: 178, kind: 'town', store: 1.25, scene: 'madison', terrain: 'marsh', water: 'lake',
        talk: [
          { who: 'A carpenter on the capitol', text: 'Judge Doty laid out this town on paper last year and talked the legislature into making it the capital. There wasn\'t a single house here then! Now we\'re raising the capitol on the hill.' },
          { who: 'A tavern keeper\'s wife', text: 'We were the first family to settle here this spring. We built a log house and took in the workmen. Fourteen of them sleep in the loft!' },
          { who: 'A Ho-Chunk woman, through an interpreter', text: 'These lakes have been our home longer than anyone can remember. We call this place Teejop, the Four Lakes. Now the treaty men come every year and want more of it.' },
        ],
      },
      {
        id: 'bluemounds', name: 'Blue Mounds', mile: 204, kind: 'fort', store: 1.35, scene: 'bluemounds', terrain: 'prairie', water: null,
        talk: [
          { who: 'A hired man at Brigham\'s', text: 'Ebenezer Brigham was the first white settler in these parts, back in \'28. When the Black Hawk War came, his place was made into a fort.' },
          { who: 'A traveling preacher', text: 'Climb the Blue Mound on a clear day and you can see forty miles. To the southwest is the lead country, hills and hollows all pocked with diggings.' },
        ],
      },
      {
        id: 'mineralpoint', name: 'Mineral Point', mile: 228, kind: 'end', scene: 'mineralpoint', terrain: 'hills', water: null,
        landOffice: 'Mineral Point',
        talk: [
          { who: 'A lead miner', text: 'They call us Badgers because the first miners dug holes in the hillsides to live in over the winter, like badgers.' },
          { who: 'A Cornish stonemason', text: 'More of my countrymen arrive every month. We know hard-rock mining from Cornwall, and we build our houses of good stone.' },
        ],
      },
    ],
  },
  north: {
    label: 'North along Lake Michigan to Green Bay',
    nodes: [
      {
        id: 'sheboygan', name: 'Sheboygan River', mile: 146, kind: 'river', scene: 'river', terrain: 'forest', water: 'lake',
        river: { depth: 3.1, width: 140, ferry: 0, guide: { by: 'A Menominee fisherman', cost: { clothing: 1 } } },
        talk: [
          { who: 'A sawmill hand', text: 'A few families and a sawmill, that\'s Sheboygan. Most settlers pass it by, but the pine here is the finest timber you ever saw.' },
          { who: 'A fisherman', text: 'Whitefish and lake trout out in the big lake, pike and walleye up the river. A man needn\'t go hungry here.' },
        ],
      },
      {
        id: 'manitowoc', name: 'Manitowoc Rapids', mile: 178, kind: 'landmark', store: 1.4, scene: 'cabins', terrain: 'forest', water: 'lake',
        talk: [
          { who: 'A trader', text: 'Manitowoc is an old Ojibwe name. They say it means "spirit land."' },
          { who: 'A mail carrier on foot', text: 'From here to Green Bay it\'s all deep woods: maple, hemlock, and pine. Watch for bear. I carry the mail through on foot, and some weeks I see more bears than people.' },
        ],
      },
      {
        id: 'foxgb', name: 'Fox River at Green Bay', mile: 218, kind: 'river', scene: 'river', terrain: 'forest', water: 'river',
        river: { depth: 5.2, width: 400, ferry: 4, ferryName: 'the Fort Howard ferry', guide: { by: 'A Menominee boatman', cost: { clothing: 2 } } },
        talk: [
          { who: 'The ferryman', text: 'The lower Fox drops a long way between Lake Winnebago and the bay, with rapids at Kakalin and De Pere. The French ran boats up it for a hundred years.' },
        ],
      },
      {
        id: 'greenbay', name: 'Green Bay', mile: 220, kind: 'end', scene: 'greenbay', terrain: 'forest', water: 'lake',
        landOffice: 'Green Bay',
        talk: [
          { who: 'A trader of the old French families', text: 'Green Bay is the oldest settlement in the Territory. My people were trading furs here before your grandfather\'s grandfather was born.' },
          { who: 'A soldier at Fort Howard', text: 'The garrison watches over the Fox and Wisconsin rivers, the old water road between the Great Lakes and the Mississippi.' },
          { who: 'A Menominee elder, through an interpreter', text: 'Last year at the Cedars our chiefs were pressed to sell four million acres. You will buy a piece of it today.' },
        ],
      },
    ],
  },
};

export function routeFor(branch) {
  return branch ? COMMON.concat(BRANCHES[branch].nodes) : COMMON.slice();
}

// Map coordinates (canvas pixels, 320x240) for each node.
export const MAP_XY = {
  chicago: [240, 220], desplaines: [226, 212], littlefort: [227, 186], southport: [228, 171], root: [229, 160],
  milwaukeeriver: [221, 140], milwaukee: [222, 137], foxriver: [197, 140], rockriver: [161, 128], madison: [113, 136],
  bluemounds: [84, 139], mineralpoint: [58, 152], sheboygan: [233, 88], manitowoc: [237, 66], foxgb: [213, 38], greenbay: [211, 34],
};

export const LEARN = [
  {
    title: 'The Wisconsin Trail',
    body: `It is 1837. One year ago Congress carved Wisconsin Territory out of Michigan Territory. Its first governor is Henry Dodge, and Madison has just been chosen as the capital, though it is still mostly surveyors' stakes.

Thousands of "Yankees" from New England and New York are pouring west. They are hungry for cheap government land, which sells for $1.25 an acre at the land offices.

You will lead a party of five from Chicago to a land office in the Territory. When you get there, the money you have left buys your farm.`,
  },
  {
    title: 'The Route',
    body: `From Chicago the trail runs north along the shore of Lake Michigan through Little Fort and Southport to Milwaukee. At Milwaukee you must choose:

WEST: the Territorial Road across the Fox and Rock rivers to Madison, past Blue Mounds, to the land office at Mineral Point in the lead mining region.

NORTH: the lakeshore trail through deep forest to the land office at Green Bay, beside old Fort Howard.

There are no bridges. Every river must be forded, floated, or ferried.`,
  },
  {
    title: 'Dangers of the Trail',
    body: `The "fever and ague," which we now call malaria, haunts the marshes in summer. Quinine helps.

Mud swallows wagons in spring, and stumps and roots break axles. Late snowstorms blow in off the lake in March. Prairie fires sweep the grasslands in dry weather. Cholera, dysentery, and typhoid travel with every crowd of emigrants.

Keep your party well fed and well clothed, and don't drive them too hard.`,
  },
  {
    title: 'The People of the Land',
    body: `This was not empty country. The Ho-Chunk, Menominee, Potawatomi, Ojibwe, and other nations had lived here for many generations.

Through treaties, many signed under heavy pressure, the United States took most of the land in southern Wisconsin during the 1830s, and many Native families were forced to move away. In 1837 they were still very much present. They traded, guided travelers across rivers, and fished and hunted on their homelands.`,
  },
  {
    title: 'Choices on the Trail',
    body: `Along the way you will face many decisions. Will you join a settlers' claim club? Trust a stranger's shortcut? Spend three days hauling ore in the lead diggings?

Some trouble takes a steady hand. You may have to steer your wagon across a ford, heave it out of a mud slough, or race a prairie fire to the creek. How well you do decides what happens.

Kindness to other travelers is sometimes repaid down the trail.`,
  },
  {
    title: 'Scoring',
    body: `When you reach a land office you may buy land at $1.25 an acre. Your score counts:

 - each survivor, by health
 - your remaining oxen, wagon, supplies, and cash
 - every acre you claim (2 points an acre)

The total is multiplied by your profession: speculator x1, blacksmith x2, farmer x3.

The best scores go on the Badger Ten.`,
  },
];

export const DEFAULT_TOP = [
  { name: 'Solomon Juneau', score: 7650, rating: 'Trail Guide' },
  { name: 'Juliette Kinzie', score: 5694, rating: 'Adventurer' },
  { name: 'Henry Dodge', score: 4138, rating: 'Adventurer' },
  { name: 'Increase Lapham', score: 2945, rating: 'Greenhorn' },
  { name: 'Ebenezer Brigham', score: 2052, rating: 'Greenhorn' },
  { name: 'Rosaline Peck', score: 1401, rating: 'Greenhorn' },
  { name: 'Morgan Martin', score: 1208, rating: 'Greenhorn' },
  { name: 'Gilbert Knapp', score: 920, rating: 'Greenhorn' },
  { name: 'Byron Kilbourn', score: 650, rating: 'Greenhorn' },
  { name: 'James Doty', score: 432, rating: 'Greenhorn' },
];

export function rating(score) {
  if (score >= 6000) return 'Trail Guide';
  if (score >= 3000) return 'Adventurer';
  return 'Greenhorn';
}
