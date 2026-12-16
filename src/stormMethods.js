const link=(url,title)=>`<a href="${url}" target="_blank" rel="noreferrer noopener">${title}</a>`
export function stormMethods(years=3){
 return `<p><strong>One planting, two exposures.</strong> The trial copies your selected layout twice. Both copies have the same tree ages, site, weather and manual setback. Only one has the windbreak. Your saved plans stay unchanged.</p>
 <h3>What the storm does</h3>
 <p>The year clock holds for six seconds at 1×. Wind bends the trees and carries away fruit and leaves. The rain and debris illustrate the event. Their amounts have no role in the harvest calculation.</p>
 <p>For each tree the model finds the first field edge upwind. A row can reduce wind if the treetop is lower than the row. Its effect depends on the angle, row length, height difference and distance downwind. Read the ${link('https://github.com/ka-moamoa/ulu-grove#test-a-windbreak-on-hawaiʻi-island','shelter calculation')}.</p>
 <p>Each view shows mean wind at the treetops in knots. The model tracks the highest adjusted speed for each tree separately. It divides that speed by 30 knots, squares the result, then multiplies by the assumed loss at 30 knots. Loss stops at 100%. The selected event replaces any previously applied storm in this trial.</p>
 <h3>How harvest returns</h3>
 <p>For this trial the penalty falls in equal steps to zero over ${years===1?'one year':years+' years'}. A 60% hit with three-year recovery means losses of 60%, 40%, 20%, then 0% of each year’s own no-storm crop. The absolute loss can grow while the percentage shrinks as young trees mature.</p>
 <p>Trees already planted at the time of the storm can carry damage into their bearing years. Later plantings escape it. Foliage fills in between annual results. The bars show how much of each year’s no-storm harvest remains. Blank years have no crop to compare.</p>
 <h3>What field reports tell us</h3>
 <p>After Cyclone Winston, a ${link('https://pafpnet.spc.int/attachments/article/855/Pacific%20Island%20Breadfruit%20Market%20and%20Marketing%20Final%20Report%20%28March%202018%29_final.pdf#page=27','Fiji orchard report')} described fruiting again about three months later. A ${link('https://documents.worldbank.org/curated/en/916131468300844687/pdf/701690ESW0P1160C00agriculture0samoa.pdf#page=31','Samoa risk assessment')} estimated at least six months of lost production for damaged breadfruit. First fruit and full harvest are different milestones.</p>
 <p>The wind response, foliage loss and linear recovery are adjustable scenarios. No local ʻulu recovery curve has been fitted. The model assumes trees survive and windbreaks remain intact. It omits flooding, disease, replanting and damage to other crops.</p>
 <h3>Wind sources</h3>
 <p>Custom wind is hypothetical. You can also use ${link('https://github.com/ka-moamoa/ulu-grove/tree/main/data','airport observations')}, ${link('https://github.com/ka-moamoa/ulu-grove/tree/main/atlas/wind','regional WRF forecasts')} at a pin or a ${link('https://github.com/ka-moamoa/ulu-grove/tree/main/weather','WeatherNext replay')}. Samples play in order with equal screen time. Gusts are excluded. The trial fades the wind in and out for display.</p>`
}
