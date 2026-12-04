/** Clickable parts of the Arden AW-4. Ids are referenced by scenario locate steps. */
export const PARTS = {
  frame: { name: "Main frame", about: "Side frames and base that hold the printing unit." },
  feeder: { name: "Feeder pile", about: "Stack of blank sheets, raised to the feeder head as it empties." },
  suction: { name: "Feeder suction head", about: "Vacuum cups lift the top sheet and pass it to the feed table." },
  feedtable: { name: "Feed table", about: "Belts carry each sheet down to the front lays." },
  frontlays: { name: "Front lays", about: "Stops that square each sheet before the cylinder grippers take it." },
  photoeye: { name: "Sheet-arrival photo eye", about: "Sensor that checks each sheet reaches the front lays on time." },
  vacuum: { name: "Vacuum pump and hoses", about: "Supplies suction to the feeder head cups." },
  ink: { name: "Inking rollers", about: "Spread ink from the fountain evenly onto the plate." },
  plate: { name: "Plate cylinder", about: "Carries the printing plate with the image." },
  blanket: { name: "Blanket cylinder", about: "Rubber blanket that takes ink from the plate and offsets it onto paper." },
  impression: { name: "Impression cylinder", about: "Presses the sheet against the blanket." },
  guard: { name: "Unit safety guard", about: "Clear guard over the cylinders. The press stops if it is open." },
  interlock: { name: "Guard interlock switch", about: "Safety switch that tells the press the guard is closed." },
  motor: { name: "Main drive motor", about: "Turns every cylinder through the drive belt and gears." },
  belt: { name: "Drive belt", about: "Connects the motor pulley to the press drive pulley." },
  cabinet: { name: "Electrical cabinet", about: "Holds the main drive, fuses, relays and the PLC." },
  hmi: { name: "Control screen (HMI)", about: "Operator screen that shows status and error codes." },
  delivery: { name: "Delivery pile", about: "Printed sheets stack here." },
  stacklight: { name: "Tower light", about: "Green means running, red means a fault has stopped the press." },
  press2: { name: "Press 2 (identical, next door)", about: "Same model as yours. Handy for swapping a part to test it." },
  bench: { name: "Tool bench", about: "Multimeter, calipers, vacuum gauge, lockout kit and spare parts." },
} as const;

export type PartId = keyof typeof PARTS;
export const PART_IDS = Object.keys(PARTS) as PartId[];
