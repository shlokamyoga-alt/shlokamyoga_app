import {ChevronDown,Leaf} from 'lucide-react';

export default function StudentDietPlanner(){
 return <section className="nutrition-panel nutrition-student">
   <a className="nutrition-heading" href="/learn/diet" style={{textDecoration:'none',color:'inherit'}}>
     <span className="nutrition-leaf"><Leaf size={25}/></span><span><strong>Diet Plan</strong><small>Shlokam Yoga Nutrition Planner</small></span><ChevronDown size={20}/>
   </a>
 </section>;
}
