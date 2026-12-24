import type { EstimateItem, Tariff } from './energy';
export function csvCell(value:unknown):string {
 const text=String(value??'');
 const safe=typeof value==='string'&&/^\s*[=+@-]/.test(text)?`'${text}`:text;
 return `"${safe.replaceAll('"','""')}"`;
}
export function csvDocument(rows:unknown[][]):string { return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'); }
type Report={title:string;rows:unknown[][];version:string;days:number;assumptions:string[];items:EstimateItem[];tariff?:Tariff};
export async function savePdfReport(report:Report){
 const {jsPDF}=await import('jspdf');const pdf=new jsPDF();let y=22;
 const clean=(v:unknown)=>String(v??'').replace(/[\u2010-\u2015]/g,'-').replaceAll('₹','INR ').replaceAll('→','to').replaceAll('±','+/-').replaceAll('×','x');
 const display=(v:unknown)=>typeof v==='number'?new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(v):clean(v);
 const header=()=>{pdf.setTextColor('#147b66');pdf.setFont('helvetica','bold');pdf.setFontSize(10);pdf.text('WATTWISE AI 2.0',17,13);pdf.setDrawColor('#dfe9e1');pdf.line(17,16,193,16);};
 const page=()=>{pdf.addPage();y=26;header();};const ensure=(height:number)=>{if(y+height>276)page();};
 const text=(value:unknown,size=10,bold=false)=>{pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor('#183a35');const lines=pdf.splitTextToSize(clean(value),176) as string[];for(const line of lines){ensure(size*.48+2);pdf.text(line,17,y);y+=size*.48;}y+=4;};
 const section=(title:string)=>{ensure(20);y+=5;text(title,13,true);};
 const table=(headers:unknown[],rows:unknown[][],widths:number[])=>{
  const head=()=>{ensure(13);pdf.setFillColor('#eaf3ec');pdf.rect(17,y-4,176,11,'F');pdf.setTextColor('#396659');pdf.setFont('helvetica','bold');pdf.setFontSize(8);let x=19;headers.forEach((value,i)=>{pdf.text(pdf.splitTextToSize(clean(value),widths[i]-4),x,y);x+=widths[i];});y+=12;};head();
  rows.forEach(row=>{pdf.setFont('helvetica',row[0]==='TOTAL'?'bold':'normal');pdf.setFontSize(9);const cells=headers.map((_,i)=>pdf.splitTextToSize(display(row[i]),widths[i]-4) as string[]);const height=Math.max(...cells.map(c=>c.length))*4.2+6;if(y+height>274){page();head();}pdf.setTextColor('#183a35');let x=19;cells.forEach((lines,i)=>{pdf.text(lines,x,y);x+=widths[i];});y+=height;pdf.setDrawColor('#e6ede7');pdf.line(17,y-5,193,y-5);});y+=3;
 };
 header();y=28;text(report.title,17,true);text(`Generated ${new Date().toISOString()} (UTC)`,8);text(`Calculation version ${report.version} | ${report.days} inclusive days | Currency ${report.tariff?.currency||'INR'}`,9);
 const totalIndex=report.rows.findIndex(row=>row[0]==='TOTAL');
 section('Appliance energy estimates');table(report.rows[0],report.rows.slice(1,totalIndex+1),[65,31,27,26,27]);
 section('Reviewed bill and modeled cost');
 const summary=report.rows.filter(row=>['Reviewed billed kWh','Billed amount','Modeled total cost','Energy-only modeled cost','Fixed charges','Tax / surcharges','Billed minus modeled kWh'].includes(String(row[0])));
 table(['Measure','Currency / notes','Value'],summary,[88,44,44]);
 const recIndex=report.rows.findIndex(row=>row[0]==='Recommendations');
 const scenarioIndex=report.rows.findIndex(row=>row[0]==='Saved scenarios');
 const recs=report.rows.slice(recIndex+1,scenarioIndex).filter(row=>row.length>0);
 section('Calculated savings opportunities');if(recs.length)table(['Target appliance','Energy saved (kWh)','Energy cost saved'],recs,[76,50,50]);else text('Add schedules and a tariff to calculate opportunities.');
 text('Each opportunity is an individual scenario: one fewer scheduled hour/day or one discretionary cycle/week. Do not add savings together without simulating the combined changes. Fixed charges remain. Only reduce usage when practical and safe.',8);
 const scenarios=report.rows.slice(scenarioIndex+1).filter(row=>row.length>0&&row[0]!=='Scenario assumptions');section('Saved scenario results');if(scenarios.length)table(['Scenario','Baseline kWh','Proposed kWh','Saved kWh','Energy cost saved'],scenarios,[64,28,28,27,29]);else text('No saved scenarios for this property.');
 section('Tariff and interpretation');text(`Configured tariff: ${JSON.stringify(report.tariff||'Not configured')}`,9);report.assumptions.forEach(a=>text(a,9));text('Billed energy is aggregate metered consumption. Appliance values are modeled estimates with editable assumptions. A discrepancy does not identify a device reading. Savings and forecast ranges are estimates, not guarantees.',9);
 section('Appliance assumptions');report.items.forEach(item=>{ensure(28);text(`${item.name}: ${display(item.kwh)} kWh (range ${display(item.lowKwh)}-${display(item.highKwh)})`,10,true);item.assumptions.forEach(a=>text(a,8));});
 const pages=pdf.getNumberOfPages();for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setFont('helvetica','normal');pdf.setTextColor('#7d9185');pdf.text('WattWise | Transparent modeled estimates',17,287);pdf.text(`${i} / ${pages}`,193,287,{align:'right'});}
 pdf.save('wattwise-report.pdf');
}
