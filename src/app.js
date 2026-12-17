// Start Here uses the same field and calculations with a smaller set of controls.
// Instantiate exactly one controller, including in the single-file offline build.
const query=new URLSearchParams(location.search)
if(query.get('learn')==='1'){
 document.body.classList.add('learning')
 import('./course.js').then(m=>m.learn()).catch(e=>{
  document.getElementById('loading').innerHTML='<b>The practice plot could not open.</b><span>Try a browser with WebGL 2 enabled.</span><a href="course.html">Open the workbook</a>'
  console.error(e)
 })
}else import('./main.js')
