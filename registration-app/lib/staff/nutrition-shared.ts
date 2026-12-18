import {z} from 'zod';import {addDays,currentPlan,planExpiry,today,type Student} from './model.ts';
export const mealSlots=['Breakfast','Mid-morning','Lunch','Evening snack','Dinner'] as const;
export const allergyOptions=['Milk','Egg','Peanut','Tree nuts','Gluten','Soy','Sesame','Fish','Shellfish'] as const;
const timeSchema=z.string().regex(/^\d{2}:\d{2}$/).refine(v=>Number(v.slice(0,2))<24&&Number(v.slice(3))<60,'Choose a valid time');
export const nutritionProfile=z.object({age:z.number().int().min(18).max(100),height:z.number().min(100).max(230),weight:z.number().min(30).max(250),goal:z.enum(['Maintain weight','Weight loss support','Weight gain support']),food:z.enum(['Vegetarian','Egg allowed','Non-vegetarian']),activity:z.enum(['Mostly seated','Moderately active','Very active']),budget:z.enum(['Everyday','Flexible']),allergies:z.array(z.enum(allergyOptions)).max(9),severeAllergy:z.boolean(),otherAllergies:z.string().trim().max(500),dislikes:z.string().trim().max(500),conditions:z.string().trim().max(1000),medicines:z.string().trim().max(1000),restrictions:z.string().trim().max(1000),special:z.enum(['None','Pregnant / breastfeeding','Kidney / liver disease','Eating disorder or medically restricted diet']),breakfast:timeSchema,lunch:timeSchema,dinner:timeSchema,sleep:z.string().trim().max(100),consent:z.literal(true)}).refine(p=>p.breakfast<p.lunch&&p.lunch<p.dinner,{path:['dinner'],message:'Choose breakfast, lunch and dinner times in chronological order.'});
export type NutritionProfile=z.infer<typeof nutritionProfile>;
export const blankNutritionProfile:NutritionProfile={age:30,height:165,weight:70,goal:'Maintain weight',food:'Vegetarian',activity:'Moderately active',budget:'Everyday',allergies:[],severeAllergy:false,otherAllergies:'',dislikes:'',conditions:'',medicines:'',restrictions:'',special:'None',breakfast:'08:00',lunch:'13:00',dinner:'19:30',sleep:'',consent:true};
export type Ingredient={name:string,amount:number,unit:string};
export type Meal={id:string,name:string,portion:string,ingredients:Ingredient[],allergens:string[],kind:'veg'|'egg'|'meat',instructions:string};
export type MealEntry={slot:typeof mealSlots[number],time:string,meal:string,alternatives:string[],portion:string};
export type NutritionWeek={id:string,start:string,end:string,created:string,notes:string,days:{day:string,meals:MealEntry[]}[],approved?:string,approvedBy?:string,clinicalReviewed?:boolean};
export type NutritionRecord={profile?:NutritionProfile,override:boolean|null,draft?:NutritionWeek,published?:NutritionWeek,history:NutritionWeek[]};
export const emptyNutritionRecord: NutritionRecord={override:null,history:[]};
export const nutritionGroups=['week','month','quarter','year','other'] as const;
export type NutritionSettings={enabled:boolean,groups:Record<typeof nutritionGroups[number],boolean>};
export const defaultNutritionSettings:NutritionSettings={enabled:true,groups:{week:false,month:false,quarter:true,year:true,other:false}};
export function nutritionGroup(s:Student){const p=currentPlan(s);return p.days===7?'week':p.months===1?'month':p.months===3?'quarter':p.months===12?'year':'other'}
export function nutritionAllowed(s:Student,c:NutritionSettings,r:NutritionRecord){const p=currentPlan(s);return !s.paused&&!s.trashedAt&&p.start<=today()&&planExpiry(p)>today()&&p.fee>0&&p.paid>=p.fee&&c.enabled&&nutritionGroup(s)!=='week'&&c.groups[nutritionGroup(s)]&&r.override!==false}
export function bmi(p:NutritionProfile){return p.age<20?null:Math.round(p.weight/(p.height/100)**2*10)/10}
const item=(name:string,amount:number,unit='g'):Ingredient=>({name,amount,unit});
const recipe=(id:string,name:string,portion:string,ingredients:Ingredient[],allergens:string[]=[],kind:Meal['kind']='veg'):Meal=>({id,name,portion,ingredients,allergens,kind,instructions:'Cook with a modest amount of oil. Use clean utensils and check packaged ingredients and cross-contact warnings for your allergies. Portions are examples for instructor review.'});
// Original meal ideas, not disease-specific prescriptions. No calorie estimates are inferred from photos.
export const mealLibrary:Record<string,Meal[]>={
 Breakfast:[
 recipe('idli','Idli with vegetable sambar','2 medium idlis + 1 bowl sambar',[item('Idli batter',120),item('Toor dal',30),item('Mixed vegetables',100)]),
 recipe('pesarattu','Pesarattu with vegetables','2 small pesarattu + vegetables',[item('Green gram',60),item('Mixed vegetables',100)]),
 recipe('poha','Vegetable poha with boiled chana','1 bowl poha + ½ bowl chana',[item('Poha',45),item('Chickpeas (dry)',30),item('Mixed vegetables',100)]),
 recipe('upma','Vegetable upma with dal','1 bowl upma + ½ bowl dal',[item('Semolina',50),item('Moong dal',30),item('Mixed vegetables',100)],['Gluten']),
 recipe('dosa','Dosa with sambar','2 small dosas + 1 bowl sambar',[item('Dosa batter',120),item('Toor dal',30),item('Mixed vegetables',100)]),
 recipe('ragi','Ragi dosa with moong dal','2 small dosas + ½ bowl dal',[item('Ragi flour',50),item('Moong dal',35),item('Mixed vegetables',100)]),
 recipe('chilla','Besan vegetable chilla','2 small chillas',[item('Besan',60),item('Mixed vegetables',120)]),
 recipe('oats','Savoury certified gluten-free oats with dal','1 bowl',[item('Certified gluten-free oats',45),item('Moong dal',30),item('Mixed vegetables',100)]),
 recipe('eggtoast','Eggs, whole-wheat toast and vegetables','2 eggs + 1 slice toast + vegetables',[item('Egg',2,'piece'),item('Whole-wheat bread',1,'slice'),item('Mixed vegetables',100)],['Egg','Gluten'],'egg')],
 Lunch:[
 recipe('dalrice','Rice, dal and vegetables','1 small bowl rice + 1 bowl dal + vegetables',[item('Rice (dry)',60),item('Toor dal',40),item('Mixed vegetables',180)]),
 recipe('roti','Roti, chana and vegetables','2 small rotis + ¾ bowl chana + vegetables',[item('Whole-wheat flour',60),item('Chickpeas (dry)',45),item('Mixed vegetables',180)],['Gluten']),
 recipe('millet','Millet, moong dal and vegetables','1 bowl millet + ¾ bowl dal + vegetables',[item('Millet (dry)',60),item('Moong dal',45),item('Mixed vegetables',180)]),
 recipe('rajma','Rice, rajma and salad','1 small bowl rice + ¾ bowl rajma + salad',[item('Rice (dry)',55),item('Kidney beans (dry)',45),item('Salad vegetables',180)]),
 recipe('jowar','Jowar roti, dal and greens','2 small rotis + ¾ bowl dal + greens',[item('Jowar flour',60),item('Toor dal',40),item('Leafy greens',150)]),
 recipe('khichdi','Vegetable moong khichdi','1 large bowl + salad',[item('Rice (dry)',45),item('Moong dal',40),item('Mixed vegetables',180)]),
 recipe('lentil','Lentil rice with vegetables','1 bowl rice + lentils + vegetables',[item('Rice (dry)',55),item('Masoor dal',45),item('Mixed vegetables',180)]),
 recipe('lobia','Lobia rice bowl','1 rice bowl with lobia and vegetables',[item('Rice (dry)',55),item('Lobia (dry)',45),item('Mixed vegetables',180)]),
 recipe('chicken','Rice, chicken and vegetables','1 small bowl rice + 100 g cooked chicken + vegetables',[item('Rice (dry)',55),item('Chicken (raw)',140),item('Mixed vegetables',180)],[],'meat')],
 Dinner:[],
 'Mid-morning':[
 recipe('guava','Guava','1 medium guava',[item('Guava',1,'piece')]),recipe('apple','Apple','1 small apple',[item('Apple',1,'piece')]),recipe('orange','Orange','1 medium orange',[item('Orange',1,'piece')]),recipe('papaya','Papaya','1 bowl',[item('Papaya',150)]),recipe('pear','Pear','1 small pear',[item('Pear',1,'piece')]),recipe('banana','Banana','1 small banana',[item('Banana',1,'piece')]),recipe('melon','Melon','1 bowl',[item('Melon',150)])],
 'Evening snack':[
 recipe('chana','Boiled chickpeas and cucumber','½ bowl chickpeas + cucumber',[item('Chickpeas (dry)',35),item('Cucumber',80)]),recipe('moong','Cooked moong salad','¾ bowl',[item('Green gram',40),item('Salad vegetables',80)]),recipe('corn','Boiled sweetcorn','1 small bowl',[item('Sweetcorn',100)]),recipe('roasted','Roasted chana','1 small handful',[item('Roasted chana',30)]),recipe('sweetpotato','Boiled sweet potato','1 small',[item('Sweet potato',100)]),recipe('lobiasnack','Cooked lobia salad','½ bowl',[item('Lobia (dry)',35),item('Salad vegetables',80)]),recipe('curd','Plain curd with fruit','¾ cup curd + fruit',[item('Plain curd',150),item('Seasonal fruit',80)],['Milk'])]
};
mealLibrary.Dinner=mealLibrary.Lunch.map(m=>({...m,id:'d-'+m.id}));
export function mealById(id:string){return Object.values(mealLibrary).flat().find(m=>m.id===id)}
export function safeMeal(m:Meal,p:NutritionProfile){const excluded=p.dislikes.toLowerCase().split(/[,\n]/).map(s=>s.trim()).filter(Boolean);return !(p.food==='Vegetarian'&&m.kind!=='veg'||p.food==='Egg allowed'&&m.kind==='meat')&&!m.allergens.some(a=>p.allergies.includes(a as typeof allergyOptions[number]))&&!excluded.some(s=>(m.name+' '+m.ingredients.map(i=>i.name).join(' ')).toLowerCase().includes(s))}
export function reviewReasons(p:NutritionProfile){return [p.age<20?'Under 20: individual professional assessment is required.':'',p.special!=='None'?p.special:'',p.severeAllergy?'Severe allergy: clinician-approved individual plan required.':'',p.otherAllergies?'Other allergies need an individual ingredient assessment.':'',p.conditions?'Health conditions disclosed.':'',p.medicines?'Medication review required.':'',p.restrictions?'Prescribed restrictions must be checked.':'',bmi(p)!==null&&(bmi(p)!<18.5||bmi(p)!>=40)?'BMI warrants individual clinical review.':''].filter(Boolean)}
export function generateNutrition(p:NutritionProfile,student:string,start:string,history:NutritionWeek[]):NutritionWeek{
 if(p.special!=='None'||p.severeAllergy||p.otherAllergies||p.age<20||bmi(p)!<18.5)throw Error('Please arrange an individual clinician/dietitian-approved plan. Automatic meal drafting is not suitable for this profile.');
 let seed=0;for(const c of student+start+history.length)seed=(seed*31+c.charCodeAt(0))>>>0;
 const midpoint=(a:string,b:string)=>{const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));const n=Math.floor((minutes(a)+minutes(b))/2);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};const times=[p.breakfast,midpoint(p.breakfast,p.lunch),p.lunch,midpoint(p.lunch,p.dinner),p.dinner];
 const days=Array.from({length:7},(_,day)=>({day:addDays(start,day),meals:mealSlots.map((slot,idx)=>{const options=mealLibrary[slot].filter(m=>safeMeal(m,p));if(options.length<2)throw Error('Not enough suitable '+slot+' options. Ask the instructor for an individual plan.');const previous=history.at(-1)?.days[day]?.meals[idx]?.meal;let pick=(seed+day+idx*3)%options.length;if(options[pick].id===previous)pick=(pick+1)%options.length;const meal=options[pick];return {slot,time:times[idx],meal:meal.id,alternatives:options.filter(m=>m.id!==meal.id).map(m=>m.id),portion:meal.portion}})}));
 return {id:crypto.randomUUID(),start,end:addDays(start,6),created:new Date().toISOString(),notes:'Follow the portions and timings reviewed by your instructor. Check ingredients before eating. Contact the studio if an option does not suit you. Snacks can be adjusted to your routine during review.',days};
}
export function shoppingList(w:NutritionWeek){const map=new Map<string,Ingredient>();for(const day of w.days)for(const entry of day.meals)for(const i of mealById(entry.meal)?.ingredients??[]){const key=i.name+'|'+i.unit;map.set(key,{...i,amount:(map.get(key)?.amount??0)+i.amount})}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))}
