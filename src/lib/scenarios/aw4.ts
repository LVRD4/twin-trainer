import type { Scenario } from "./types.ts";

/**
 * Draft scenarios for the fictional Arden AW-4 sheetfed press.
 * Written as placeholders so the flow works end to end: Mikey replaces them with real errors.
 */
export const AW4_SCENARIOS: Scenario[] = [
{
  id:'E-112', title:'Sheet late at front lays', draft:true,
  hmi:{code:'E-112',text:'SHEET LATE AT FRONT LAYS',detail:'Feeder timing fault · press stopped'},
  symptoms:'The press stopped. A sheet sits skewed on the feed table and never reached the front lays.',
  tools:['Vacuum gauge','Hand tools','Spare suction cups'],
  rootCause:'Torn rubber on one feeder suction cup leaked vacuum, so sheets lifted late and skewed.',
  fix:'Replaced the cup, test-fed 50 sheets in inch mode, E-112 cleared.',
  steps:[
    {id:'s1',type:'locate',prompt:'Where do you start looking? Click the area on the machine.',answer:['feedtable','frontlays'],
     hint:'E-112 is about the sheet arriving late. Follow the sheet path into the press.',
     miss:'That part is not on the sheet path into the press.',found:'Right: the sheet path from the feed table to the front lays.'},
    {id:'s2',type:'choice',prompt:'The sheet came in late and crooked. What do you do first?',options:[
      {id:'a',text:'Run a slow test feed (inch mode) and watch how the feeder head picks up the sheet',cat:'mech',result:'next',feedback:'Good. You see the problem before you change anything.'},
      {id:'b',text:'Replace the sheet-arrival photo eye',cat:'elec',skip:true,result:'dead',feedback:'New sensor, same error. The sensor saw the sheet fine. The sheet was just late. You used a part and 40 minutes.'},
      {id:'c',text:'Reload the press program from the HMI',cat:'soft',skip:true,result:'dead',feedback:'Program reloaded, error comes right back. Software is the last suspect when a sheet is physically crooked.'}]},
    {id:'s3',type:'locate',prompt:'In inch mode the sheet lifts on one side only. Click the part that picks up the sheet.',answer:['suction'],
     hint:'The feeder head uses vacuum cups to lift the top sheet.',miss:'That part does not lift the sheet.',found:'Right: the feeder suction head.'},
    {id:'s4',type:'choice',prompt:'One cup barely grips the paper. What next?',options:[
      {id:'a',text:'Put a vacuum gauge on the head, then inspect each cup and hose',cat:'mech',result:'next',feedback:'Measured, not guessed.'},
      {id:'b',text:'Turn the vacuum pump up to maximum',cat:'mech',result:'dead',feedback:'Grip improves a little, then sheets start double-feeding. You treated the symptom, not the cause.'},
      {id:'c',text:'Replace the vacuum pump',cat:'mech',result:'dead',feedback:'The gauge at the pump reads normal. The pump was fine. That was an expensive guess.'}]},
    {id:'s5',type:'choice',prompt:'Vacuum is normal at the pump but low at one cup. Most likely cause?',options:[
      {id:'a',text:'Torn suction cup rubber. Replace the cup',cat:'mech',result:'finish',feedback:'Found it.'},
      {id:'b',text:'The pump is failing',cat:'mech',result:'dead',feedback:'A weak pump would make every cup read low, not one.'},
      {id:'c',text:'Bad wiring on the vacuum sensor',cat:'elec',skip:true,result:'dead',feedback:'Low vacuum at one cup is an air leak. Wiring cannot cause that.'}]}
  ]
},
{
  id:'E-207', title:'Main drive fault', draft:true,
  hmi:{code:'E-207',text:'MAIN DRIVE FAULT',detail:'Drive tripped on start'},
  symptoms:'The press will not start. The main drive trips as soon as Start is pressed.',
  tools:['Lockout kit','Multimeter','Fuse puller'],
  rootCause:'A blown fuse on one phase (L3) feeding the main drive caused input phase loss.',
  fix:'Replaced the fuse, tightened the loose terminal that overheated it, press started.',
  steps:[
    {id:'s1',type:'choice',prompt:'E-207 on start. What do you do first?',options:[
      {id:'a',text:'Lock out the press, then turn the drive by hand to check for a jam',cat:'mech',result:'next',feedback:'Right. A jammed press trips the drive too, so rule that out first.'},
      {id:'b',text:'Open the cabinet and start measuring voltage at the drive',cat:'elec',skip:true,result:'dead',feedback:'Hold on. Rule out a mechanical jam first. A jam trips the drive just like an electrical fault.'},
      {id:'c',text:'Replace the main drive motor',cat:'mech',result:'dead',feedback:'A big, expensive guess. The motor tests fine later.'}]},
    {id:'s2',type:'locate',prompt:'Lockout done. Click a part you would turn by hand to check for a jam.',answer:['motor','belt','plate','blanket','impression'],
     hint:'Turning the drive pulley or a cylinder shows whether anything is jammed.',miss:'That will not tell you if the drive train is jammed.',found:'Right: if the drive train turns freely, there is no jam.'},
    {id:'s3',type:'choice',prompt:'Everything turns freely and the belt tension is good. Next?',options:[
      {id:'a',text:'Read the drive fault code and check incoming power with a multimeter',cat:'elec',result:'next',feedback:'Good. Mechanical is ruled out, so now electrical.'},
      {id:'b',text:'Swap in the identical drive from the press next door to test',cat:'elec',result:'next',feedback:'Smart shortcut. The borrowed drive trips too, so the drive itself is not the problem. Check power next.'},
      {id:'c',text:'Reset the fault and keep trying to start',cat:'soft',result:'dead',feedback:'It trips every time. Repeated resets can damage the drive.'}]},
    {id:'s4',type:'locate',prompt:'The drive reports "input phase loss". Click where you would trace incoming power.',answer:['cabinet'],
     hint:'The drive, fuses and relays live together.',miss:'Incoming power is not traced there.',found:'Right: the electrical cabinet.'},
    {id:'s5',type:'choice',prompt:'Multimeter at the drive input: L1–L2 480 V, L2–L3 0 V, L1–L3 0 V. Most likely cause?',options:[
      {id:'a',text:'Blown fuse on L3 feeding the drive. Test the fuses and replace',cat:'elec',result:'finish',feedback:'Found it.'},
      {id:'b',text:'The drive is bad',cat:'elec',result:'dead',feedback:'The drive cannot run without all three phases. It is reporting correctly.'},
      {id:'c',text:'The PLC program is corrupted',cat:'soft',skip:true,result:'dead',feedback:'The meter already shows a missing phase. Software cannot cause that.'}]}
  ]
},
{
  id:'E-305', title:'Guard open, but it is closed', draft:true,
  hmi:{code:'E-305',text:'GUARD OPEN · UNIT 1',detail:'Safety circuit open · press stopped'},
  symptoms:'The screen says the unit guard is open, but it looks closed.',
  tools:['Calipers','Multimeter','Hand tools'],
  rootCause:'A loose actuator bracket let the guard tab miss the interlock switch.',
  fix:'Re-aligned and tightened the bracket, checked switch continuity, guard closes cleanly.',
  steps:[
    {id:'s1',type:'locate',prompt:'Click the part the error is about.',answer:['guard','interlock'],
     hint:'E-305 names the guard on unit 1.',miss:'The error is not about that part.',found:'Right: the unit guard and its switch.'},
    {id:'s2',type:'choice',prompt:'The guard looks closed. What do you do?',options:[
      {id:'a',text:'Open and close the guard while watching the actuator tab line up with the switch',cat:'mech',result:'next',feedback:'Good. You check the movement first.'},
      {id:'b',text:'Jumper out the interlock so the press can keep running',cat:'safety',result:'dead',feedback:'Never bypass a safety device. That is how people get hurt, and it does not fix anything.'},
      {id:'c',text:'Replace the interlock switch',cat:'elec',skip:true,result:'dead',feedback:'New switch, same error. The tab still misses it.'}]},
    {id:'s3',type:'locate',prompt:'The tab misses the switch by a few millimetres. Click the interlock switch.',answer:['interlock'],
     hint:'The small yellow switch at the top corner of the guard.',miss:'That is not the interlock switch.',found:'Right: the interlock switch.'},
    {id:'s4',type:'choice',prompt:'The tab is out of line. How do you fix it?',options:[
      {id:'a',text:'Measure the gap with calipers, re-align and tighten the bracket, then check the switch with a multimeter',cat:'mech',result:'finish',feedback:'Found and fixed it properly.'},
      {id:'b',text:'Bend the tab until it touches',cat:'mech',result:'dead',feedback:'Works for a day, then vibration bends it back.'},
      {id:'c',text:'Tape the switch closed',cat:'safety',result:'dead',feedback:'That is bypassing a safety device again.'}]}
  ]
}];
