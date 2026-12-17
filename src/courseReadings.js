// Independent practice sequence. Topic areas and project scope come from
// GoFarm Hawaiʻi's public overview. Printed workbook pages start after the cover.
const gf=(title,path)=>({title,url:'https://gofarmhawaii.org/'+path+'/'})
const coop=(title,path)=>({title:'ʻUlu Co-op · '+title,url:'https://ulu.coop/'+path})
const workbook=(topic,page)=>({
 title:'GoFarm · '+topic+' (p. '+page+')',
 url:'https://gofarmhawaii.org/wp-content/uploads/2020/06/GFH-Business-Training-Workbook.pdf#page='+(page+1)
})

export const readings=[
 {
  title:'Plant your first ʻulu',topic:'Farm goals and first harvest',
  field:'Ask a grower when their first ʻulu bore fruit. Name one cost you would have to cover while waiting.',
  links:[workbook('Farm goals',4),coop('Cultivars and yield','cultivars')]
 },
 {
  title:'Choose a site',topic:'Site and crop selection',
  field:'Walk a potential site with permission. Find a spot where water collects and ask what happens there in the driest month.',
  links:[coop('Site selection','site-selection'),{title:'UH · Rainfall Atlas',url:'https://rainfall.geography.hawaii.edu/'},gf('GoFarm · Land access','resources-for-hawaii-landowners-and-farmers')]
 },
 {
  title:'Leave a lane',topic:'Orchard design and establishment',
  field:'Measure the widest cart you expect to use. Sketch its path from gate to tree, including a turn with a full load.',
  links:[workbook('Farm layout',24),coop('Establishment','site-selection')]
 },
 {
  title:'Follow the water',topic:'Soil health and irrigation',
  field:'Ask a kalo grower how water enters and leaves a loʻi. Compare that route with drainage at an ʻuala bed after rain.',
  links:[gf('GoFarm · Irrigation','irrigation-water-management-resources'),{title:'DLNR · Streams and loʻi',url:'https://dar.hawaii.gov/learn-explore/habitat/streams/cultural-importance/'}]
 },
 {
  title:'Manage the canopy',topic:'Pruning and long-term care',
  field:'Stand at the edge of a canopy in the morning and afternoon. Mark where shade moves and ask how a grower keeps fruit within reach.',
  links:[coop('Pruning','pruning'),coop('Management calendar','management-calendar')]
 },
 {
  title:'Scout a tree',topic:'Pest and disease management',
  field:'Compare two neighboring trees. Record the date, affected plant part and pattern, then write a question for an Extension agent.',
  links:[coop('Pests and disease','pests-disease'),{title:'UH CTAHR · Diagnostics',url:'https://cms.ctahr.hawaii.edu/adsc/Services/Plant-Disease-Diagnostics-Testing'}]
 },
 {
  title:'Mix crops',topic:'Crop diversification',
  field:'Find a crop growing under trees. Ask when it went in, how much light reaches it and what the grower will change as the trees mature.',
  links:[coop('Interplanting','ulu-primer-cocrops'),gf('GoFarm · Canoe crops','canoe-crop-collection')]
 },
 {
  title:'Plan the harvest',topic:'Harvest and postharvest handling',
  field:'Follow a crate from tree to pickup with the crew. Ask which fruit the buyer accepts and where the farm records rejects.',
  links:[coop('Harvest standards','fruit-harvesting-guideline'),gf('GoFarm · Food safety','farmer-resources-2/foodsafety')]
 },
 {
  title:'Find a buyer',topic:'Business planning and marketing',
  field:'Ask a potential buyer about pounds per delivery, price, grade and payment timing. Mark each answer as confirmed or estimated.',
  links:[gf('GoFarm · Target market','identify-your-target-market-and-competition'),workbook('Sales planning',15)]
 },
 {
  title:'Check cash flow',topic:'Costs, cash flow and profitability',
  field:'Time one farm task and count everyone involved. Price those hours, including your own, and check when the bill comes due.',
  links:[workbook('Cash flow',31),{title:'GoFarm · ʻUlu cost worksheet',url:'https://docs.google.com/spreadsheets/d/1ZawOhvwm6ddEiT8QWj__XTwMuynBvpbn/edit?usp=sharing'},gf('GoFarm · Canoe crops','canoe-crop-collection')]
 },
 {
  title:'Weather a storm',topic:'Optional practice in storm recovery',
  field:'In fair weather, sketch a shelter row and mark its gaps. Ask which damage a grower would document first after a storm.',
  links:[gf('GoFarm · Disaster recovery','farm-resilience-disaster-recovery'),{title:'ʻUlu Grove · Storm research',url:'https://github.com/ka-moamoa/ulu-grove/blob/main/STORM-EVIDENCE.md'}]
 },
 {
  title:'Defend your plan',topic:'Optional design review',
  field:'Show a grower your one-acre sketch and cash plan. Ask which assumption they would test first, then record one revision.',
  links:[gf('GoFarm · AgOrchard','agorchard-courses'),workbook('Business plan checklist',42)]
 }
]
