import type { ApplianceInput } from './energy';
export type CatalogueItem = ApplianceInput & { description: string; icon: string; defaultSource: string; powerRange: [number,number] };
const entries: [string,string,number,number,string,number?,number?][] = [
 ['Split AC','Cooling',1400,6,'AirVent'],['Window AC','Cooling',1600,6,'AirVent'],['Ceiling fan','Cooling',65,8,'Fan'],['Table fan','Cooling',45,6,'Fan'],['Air cooler','Cooling',180,6,'Wind'],
 ['Refrigerator','Kitchen',150,24,'Refrigerator',250],['Chest freezer','Kitchen',200,24,'Refrigerator',350],['LED bulb','Lighting',9,5,'Lightbulb'],['LED tube','Lighting',20,5,'Lightbulb'],['Incandescent bulb','Lighting',60,4,'Lightbulb'],['Outdoor light','Lighting',15,10,'Lightbulb'],
 ['Television','Entertainment',100,4,'Tv'],['Set-top box','Entertainment',12,4,'Tv'],['Game console','Entertainment',150,2,'Gamepad2'],['Sound system','Entertainment',50,2,'Speaker'],
 ['Washing machine','Laundry',500,0,'WashingMachine',undefined,.6],['Clothes dryer','Laundry',2000,0,'WashingMachine',undefined,2.5],['Iron','Laundry',1000,.3,'Shirt'],
 ['Water heater / geyser','Heating',2000,.5,'Flame'],['Room heater','Heating',1500,3,'Heater'],['Electric blanket','Heating',80,6,'Bed'],
 ['Microwave','Kitchen',1200,.2,'Microwave'],['Induction cooktop','Kitchen',1800,1,'CookingPot'],['Electric kettle','Kitchen',1500,.15,'Coffee'],['Rice cooker','Kitchen',700,.5,'CookingPot'],['Mixer grinder','Kitchen',500,.1,'Blender'],['Toaster','Kitchen',800,.1,'Sandwich'],['Electric oven','Kitchen',2000,.5,'Microwave'],['Dishwasher','Kitchen',1500,0,'WashingMachine',undefined,1.1],['Coffee maker','Kitchen',900,.15,'Coffee'],['Water purifier','Kitchen',25,2,'Droplets'],
 ['Water pump','Water pumping',750,.5,'Waves'],['Desktop computer','Computing',200,6,'Monitor'],['Laptop','Computing',60,6,'Laptop'],['Computer monitor','Computing',30,6,'Monitor'],['Wi-Fi router','Computing',10,24,'Router'],['Printer','Computing',400,.1,'Printer'],
 ['Air purifier','Miscellaneous',45,8,'Wind'],['Vacuum cleaner','Miscellaneous',1000,.2,'Brush'],['Phone charger','Miscellaneous',10,2,'Smartphone'],
];
export const catalogue: CatalogueItem[] = entries.map(([name,category,watts,hoursPerDay,icon,annualKwh,kwhPerCycle],i)=>({
 id:`catalogue-${i+1}`,name,category,watts,hoursPerDay,icon,
 method:annualKwh?'annual':kwhPerCycle?'cycle':'continuous', annualKwh:annualKwh??0,kwhPerCycle:kwhPerCycle??0,cyclesPerWeek:kwhPerCycle?3:0,
 daysPerWeek:7,quantity:1,dutyCycle: name.includes('AC')?.65:1,seasonalMonths:[1,2,3,4,5,6,7,8,9,10,11,12],standbyWatts:0,uncertaintyPct:30,
 description:annualKwh?'Enter the annual energy from your appliance label.':kwhPerCycle?'Enter energy per cycle and weekly cycle frequency.':'Edit power and operating schedule to match your appliance.',
 defaultSource:'Illustrative estimate, not a verified device specification',powerRange:[Math.round(watts*.6),Math.round(watts*1.4)],
}));
export type PresetName = 'Low'|'Medium'|'High'|'Custom'|"I Don't Know";
const categoryHours: Record<string,[number,number,number]> = {Cooling:[3,6,10],Heating:[.25,1,3],Lighting:[2,5,9],Kitchen:[.15,.5,1],Laundry:[.1,.3,.7],Entertainment:[1,4,7],Computing:[3,6,10],'Water pumping':[.25,.5,1],Miscellaneous:[1,4,8]};
export function applyPreset(input: ApplianceInput, preset: PresetName): ApplianceInput {
 if(preset==='Custom')return {...input};
 const index=preset==='Low'?0:preset==='High'?2:1;
 if(input.method==='annual')return {...input,uncertaintyPct:preset==="I Don't Know"?50:input.uncertaintyPct??30};
 if(input.method==='cycle')return {...input,cyclesPerWeek:[1,3,6][index],uncertaintyPct:preset==="I Don't Know"?50:30};
 // Always-on devices keep a 24h schedule; uncertainty reflects unknown input rather than inventing runtime changes.
 const hoursPerDay=input.hoursPerDay===24?24:(categoryHours[input.category]??[1,4,8])[index];
 return {...input,hoursPerDay,uncertaintyPct:preset==="I Don't Know"?50:30};
}
export const presets: PresetName[]=['Low','Medium','High','Custom',"I Don't Know"];
