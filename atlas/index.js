import {soil} from './soil/soil.js'
import {rain,annualRain,rainCredit} from './rain/rain.js'
import {inflate,decodeElevation,decodeRoads,terrain} from './terrain/terrain.js'
import heights from './terrain/island.gz'
import streets from './terrain/roads.gz'

// These same two grids load regardless of the pin. Coordinates stay in the browser.
async function open(){
 const grid=decodeElevation(await inflate(heights))
 const roads=decodeRoads(await inflate(streets))
 rain(19.69,-155.13)
 return {grid,roads,soil,rain,annualRain,rainCredit,terrain:(lat,lon)=>terrain(grid,lat,lon)}
}
window.openGroveAtlas=open
