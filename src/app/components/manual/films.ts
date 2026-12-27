// Chapter times are in seconds, measured from the start of the matching MP4.
export interface Film {
  id: string;
  title: string;
  seconds: number;
  topics: string[];
  chapters: { at: number; heading: string; caption: string }[];
}
export const films: Film[] = [
  {
    id: 'corps',
    title: 'Move a corps',
    seconds: 104.84,
    chapters: [
      {
        at: 0,
        heading: 'Start with the parent army',
        caption:
          'Pause the clock. Select Army Group South at Breslau. On a phone, open the army panel to see your selection.',
      },
      {
        at: 8.36,
        heading: 'Read the counter symbols',
        caption:
          'Find the unit levels on the map. Select Corps, marked with three Xs. This changes which counters you can inspect.',
      },
      {
        at: 16.92,
        heading: 'Check the selected formation',
        caption:
          'The heading says I Army Corps. It still serves under Army Group South. Select a different corps counter if you need another one.',
      },
      {
        at: 25.6,
        heading: 'Give the corps its own command',
        caption:
          'Choose Detach for independent orders. If the parent is marching, halt it first. You need supply and must be out of combat.',
      },
      {
        at: 34.4,
        heading: 'Verify who will move',
        caption:
          'Check the name on the Army card. The corps now has its own staff. Its soldiers have come out of the parent army.',
      },
      {
        at: 42.04,
        heading: 'Open movement orders',
        caption:
          'Select Move / Attack on the corps card. Keep the clock paused until you have checked the route.',
      },
      {
        at: 48.16,
        heading: 'Choose a friendly destination',
        caption:
          'Choose Dresden from the destination list. For a different route, you can also select a movement mode and pick a sector on the map.',
      },
      {
        at: 56.2,
        heading: 'Read the staff estimate',
        caption:
          'Read the travel time, supply, fatigue and morale before contact. Low supply can leave the corps exhausted before it fights.',
      },
      {
        at: 64.52,
        heading: 'Commit the march',
        caption:
          'Press Issue march order. An estimate alone sends no troops. Check that Dresden appears on the orders card.',
      },
      {
        at: 72.4,
        heading: 'Move the clock',
        caption:
          'Step forward one hour. Watch the clock and route progress. The parent army stays behind at Breslau.',
      },
      {
        at: 80,
        heading: 'Check the first leg',
        caption:
          'The destination is Dresden. Halt cancels the remaining march. To continue, run the clock or advance a day at a time.',
      },
      {
        at: 88.56,
        heading: 'Follow the march',
        caption:
          'Here we advance several days with Shift and period. Travel takes time. Watch for a pause if an urgent report arrives.',
      },
      {
        at: 97.4,
        heading: 'Confirm arrival',
        caption:
          'Look for Holding at Dresden before giving a new order. Select Dig in to defend the sector, or plan another march.',
      },
    ],
    topics: ['first', 'orient', 'exercise', 'clock', 'scale'],
  },
  {
    id: 'division',
    title: 'Detach and reunite a division',
    seconds: 90.8,
    chapters: [
      {
        at: 0,
        heading: 'Select division scale',
        caption:
          'With Army Group South selected, choose Division, marked with two Xs. You can go directly to this level.',
      },
      {
        at: 7.48,
        heading: 'Read the division name',
        caption:
          'Verify the 1st Infantry Division. Click another division counter on the map to change which formation you are inspecting.',
      },
      {
        at: 15,
        heading: 'Inspect smaller elements',
        caption:
          'Regiment shows the units inside the division. A regiment can guard a crossing, but has far fewer troops for a battle.',
      },
      {
        at: 22.72,
        heading: 'Return to division scale',
        caption:
          'Select Division again before detaching. Check the heading so you take the whole division into action.',
      },
      {
        at: 29.2,
        heading: 'Make it independent',
        caption:
          'Detach for independent orders creates a separate command. Equipment and soldiers come from the original formation.',
      },
      {
        at: 36.4,
        heading: 'Plan a short move',
        caption:
          'Choose Move / Attack. We will position this division at nearby Oppeln while the other divisions stay at Breslau.',
      },
      {
        at: 43.64,
        heading: 'Choose Oppeln',
        caption:
          'Pick Oppeln in the destination list. The estimate opens before you commit. Friendly ground lets you practice without attacking.',
      },
      {
        at: 52.16,
        heading: 'Issue the division order',
        caption:
          'Press Issue march order. Check the division name and the destination together before you let time run.',
      },
      {
        at: 58.64,
        heading: 'Cancel before departure',
        caption:
          'For this exercise, press Halt while still paused. If the unit already arrived, march it back to the parent sector first.',
      },
      {
        at: 67.12,
        heading: 'Open command details',
        caption:
          'To put the division back, halt both commands in the same supplied sector. Select the detached unit and open its commander card.',
      },
      {
        at: 75.28,
        heading: 'Rejoin the parent',
        caption:
          'Press Rejoin parent formation. If this fails, check that both units are supplied, free of combat and finished regrouping.',
      },
      {
        at: 83.72,
        heading: 'Verify the transfer',
        caption:
          'Army Group South is selected again. The division has returned to its chain of command and follows the parent army.',
      },
    ],
    topics: ['split', 'halt', 'commanders'],
  },
  {
    id: 'map',
    title: 'Give orders on the map',
    seconds: 113.48,
    chapters: [
      {
        at: 0,
        heading: 'Select the friendly counter',
        caption:
          'On the opening map, select the black armor counter west of Poznań. The gold outline shows which formation you control.',
      },
      {
        at: 8.12,
        heading: 'Check before moving',
        caption:
          'The Army card should read 7th Panzer Division. For a crowded map, use the Field armies list above the name to select a command.',
      },
      {
        at: 16.48,
        heading: 'Begin a map order',
        caption:
          'Choose Move / Attack. We will send this division to support Army Group South at Breslau by clicking the map.',
      },
      {
        at: 23.48,
        heading: 'Arm a movement mode',
        caption:
          'Choose Motorized before clicking the map. On a phone the panel closes so you can tap a sector.',
      },
      {
        at: 29.8,
        heading: 'Pick the destination on the map',
        caption:
          'Click the friendly infantry counter at Breslau once. A left click opens the estimate. A right click can commit an order immediately.',
      },
      {
        at: 38.6,
        heading: 'Check both ends of the route',
        caption:
          'Read the heading. The division should travel from Küstrin to Breslau. Cancel if the wrong sector was selected.',
      },
      {
        at: 46.24,
        heading: 'Check fuel and supply',
        caption:
          'Motorized movement burns fuel every hour. If fuel runs out the column continues on foot. Check supply on arrival before choosing a mode.',
      },
      {
        at: 55.44,
        heading: 'Compare a forced march',
        caption:
          'Scroll to Compare movement modes and choose Forced. It is faster than a normal march, but builds fatigue and reduces fighting power on the road.',
      },
      {
        at: 64.28,
        heading: 'Read the cost of speed',
        caption:
          'Compare fatigue and arrival time. Columns rest automatically at sixty-five percent fatigue. Rest can erase the time saved by a forced march.',
      },
      {
        at: 73.92,
        heading: 'Check the railway',
        caption:
          'Try Rail for a friendly route. It needs twenty coal and an intact railway. The troops cannot fight in transit and need three days to reassemble.',
      },
      {
        at: 83.2,
        heading: 'Return to motor transport',
        caption:
          'Choose Motorized again. For this short trip we want the division ready to fight when it arrives.',
      },
      {
        at: 89.44,
        heading: 'Inspect the first road',
        caption:
          'Check the route profile for terrain, crossings and weather. Use Route via above the estimate if you need a friendly waypoint.',
      },
      {
        at: 97.24,
        heading: 'Send the division',
        caption:
          'Confirm with Issue motorized order. Until then the arrows on the map are a preview.',
      },
      {
        at: 103,
        heading: 'Confirm the destination',
        caption:
          'Check that the order names Breslau. Start the clock to move. This reinforces a friendly sector. Choosing an enemy sector starts a battle on contact.',
      },
    ],
    topics: ['move', 'travel'],
  },
  {
    id: 'columns',
    title: 'Send a corps and division together',
    seconds: 120,
    chapters: [
      {
        at: 0,
        heading: 'Choose a particular corps',
        caption:
          'Start with Army Group South. Select Corps. This time we want the second corps, so look for the list below the command details.',
      },
      {
        at: 9.08,
        heading: 'Choose from the unit list',
        caption:
          'Select the second Army Corps in the list. This lets you pick the exact unit even when the counters are close together.',
      },
      {
        at: 16.28,
        heading: 'Release the chosen corps',
        caption:
          'Check the unit name, then detach it for independent orders. The rest of Army Group South will stay in Breslau.',
      },
      {
        at: 23.76,
        heading: 'Open a multi-unit plan',
        caption:
          'With the detached corps selected, open Plans. If another operation is already running, select New plan.',
      },
      {
        at: 31.48,
        heading: 'Give both units a target',
        caption:
          'Choose Poznań as the common objective. The checked formation is already assigned. Change the selection here if necessary.',
      },
      {
        at: 39.88,
        heading: 'Verify the lead column',
        caption:
          'Check the second corps in the list. This is the command you just detached. Each checked command gets its own route.',
      },
      {
        at: 47.48,
        heading: 'Add the armored division',
        caption:
          'Check 7th Panzer Division. This division already has an independent command, so you can assign it directly.',
      },
      {
        at: 55,
        heading: 'Set each movement mode',
        caption:
          'Choose Motorized for the division. Leave the corps on March. Timed arrival staggers their departures to bring both to the objective together.',
      },
      {
        at: 63.84,
        heading: 'Choose a reserve',
        caption:
          'Add 10th Army for support. We will order it to wait until the leading columns make contact.',
      },
      {
        at: 70.16,
        heading: 'Set a condition for release',
        caption:
          'Change the release menu to On contact. This reserve has to travel after the battle begins. After capture would make it a follow-up force.',
      },
      {
        at: 79.32,
        heading: 'Allow preparation time',
        caption:
          'Choose twelve hours of preparation. This adds a delay before departure. Pick No delay when the lead units need to move immediately.',
      },
      {
        at: 87.72,
        heading: 'Read the arrival schedule',
        caption:
          'Check the timing bars. The leading columns aim for the same arrival. Supply shortages and traffic can still cause delays.',
      },
      {
        at: 96.28,
        heading: 'Commit all three orders',
        caption:
          'Press Issue operation. Until you do this, the assignments are only a draft. Check the commands in Standing operations.',
      },
      {
        at: 105.04,
        heading: 'Verify the routes',
        caption:
          'Choose Show routes. Trace each approach to Poznań and identify where the reserve is waiting.',
      },
      {
        at: 111.24,
        heading: 'Check the map before starting',
        caption:
          'Exit the operation map and run the clock. Reopen Plans to check progress. Use Battles when the leading columns make contact.',
      },
    ],
    topics: ['grand', 'combined-arms'],
  },
  {
    id: 'attack',
    title: 'Attack and read the battle',
    seconds: 112.2,
    chapters: [
      {
        at: 0,
        heading: 'Start from Army Group South',
        caption:
          'In a fresh German campaign, leave opening orders off. Select Army Group South and press Move / Attack.',
      },
      {
        at: 7.4,
        heading: 'Plan an attack on Poznań',
        caption:
          'Pick Poznań. Choosing a hostile destination orders an attack once you confirm. Check the estimate before committing.',
      },
      {
        at: 15.56,
        heading: 'Protect morale on the road',
        caption:
          'Compare starting morale to arrival morale. Check fatigue and supply. If those numbers look poor, shorten the route or rest the army first.',
      },
      {
        at: 25.12,
        heading: 'Compare the two sides',
        caption:
          'Compare fighting power with observed enemy power. Troop numbers alone can mislead you when a single road limits frontage.',
      },
      {
        at: 32.48,
        heading: 'Inspect the commander and equipment',
        caption:
          'Open Compare combat factors. Look for weapons, leadership and terrain that favor one side.',
      },
      {
        at: 39.08,
        heading: 'Decide whether to reinforce',
        caption:
          'Extra troops can wait in reserve behind the front. If the attack looks weak, cancel or use Coordinate flank to add another approach.',
      },
      {
        at: 47.64,
        heading: 'Commit to the attack',
        caption:
          'For this example, choose Issue march order. The column must travel to Poznań before the fighting starts.',
      },
      {
        at: 54.92,
        heading: 'Advance to contact',
        caption:
          'Press Shift and period to advance a day at a time. Repeat until contact. Stop to review the first engagement.',
      },
      {
        at: 63.4,
        heading: 'Open the battle report',
        caption:
          'Select Battles. Choose the report for Poznań. Read the location and check whether your troops are attacking or defending.',
      },
      {
        at: 71.84,
        heading: 'Read the balance of power',
        caption:
          'The bar compares effective power in this battle. Check the number of attack directions and the frontage available to each side.',
      },
      {
        at: 79.24,
        heading: 'Explain the result',
        caption:
          'Read Combat factors. River crossings, armor support, fortifications and supply can explain an unexpected balance.',
      },
      {
        at: 87.6,
        heading: 'Check the soldiers in line',
        caption:
          'Compare the troops actually in line with the initial strength and casualties. A large army can have many soldiers waiting behind the front.',
      },
      {
        at: 96,
        heading: 'Return to the fighting',
        caption:
          'Select Locate battlefield to go back to the map. Look for a second approach or a threatened supply road before sending reserves.',
      },
      {
        at: 103.88,
        heading: 'Review the next hour',
        caption:
          'Step one hour with the period key, then reopen Battles. Compare casualties and morale over time before continuing the attack.',
      },
    ],
    topics: ['how-to-fight', 'battle', 'wait', 'morale'],
  },
  {
    id: 'breakthrough',
    title: 'Coordinate a breakthrough',
    seconds: 105.84,
    chapters: [
      {
        at: 0,
        heading: 'Find a combined attack',
        caption:
          'Start from the Army card. Open Military maneuvers to find operations available to your current forces.',
      },
      {
        at: 6.92,
        heading: 'Compare the approaches',
        caption:
          'Select All theaters. Look for the attack on Poznań involving the XIX Panzer Corps and Army Group South.',
      },
      {
        at: 14.36,
        heading: 'Read the proposed operation',
        caption:
          'Read both columns and the objective. Tanks and infantry need to fight together. A late formation can leave the first one fighting alone.',
      },
      {
        at: 23.16,
        heading: 'Send both columns',
        caption:
          'Select Execute move. The game schedules the participating commands. Keep the clock paused while you plan what happens after capture.',
      },
      {
        at: 32.32,
        heading: 'Open the follow-up orders',
        caption:
          'Check that you have Army Group South selected. Open Field orders. The heading should say On arrival at Poznań.',
      },
      {
        at: 40.2,
        heading: 'Leave infantry to guard the route',
        caption:
          'Order the infantry to repair the railway. A day of work costs two steel. Combat or low supply can interrupt repairs.',
      },
      {
        at: 48.84,
        heading: 'Return to the shared objective',
        caption:
          'Open Field orders again. The infantry assignment is saved. Find Other commands at this objective.',
      },
      {
        at: 56.2,
        heading: 'Switch to the armor',
        caption:
          'Select XIX Panzer Corps. This changes the command you are editing and keeps the infantry on repair duty.',
      },
      {
        at: 63.44,
        heading: 'Pick a second objective',
        caption:
          'Choose Łódź as the next objective. Check estimated fuel and supply after capture. Unknown enemy strength calls for reconnaissance.',
      },
      {
        at: 72.36,
        heading: 'Compare departure rules',
        caption:
          'Rapid permits departure at forty percent supply. Prepared waits for eighty. Here we accept the risk of moving earlier.',
      },
      {
        at: 80.52,
        heading: 'Protect the supply road',
        caption:
          'Leave the box unchecked. The armor waits for a supplied garrison of at least five thousand, enough fuel, and rested troops.',
      },
      {
        at: 88.96,
        heading: 'Confirm the second move',
        caption:
          'Order the advance to Łódź. The armor will first fight for Poznań. The second drive starts only if the departure conditions hold.',
      },
      {
        at: 97.76,
        heading: 'Monitor the standing order',
        caption:
          'Check the next objective on the Army card. Once time runs, reopen Field orders to see delays or cancel the follow-up.',
      },
    ],
    topics: ['maneuvers', 'field-orders', 'consolidate'],
  },
  {
    id: 'pocket',
    title: 'Close an encirclement',
    seconds: 108.96,
    chapters: [
      {
        at: 0,
        heading: 'Start with the supply map',
        caption:
          'Open Supply from the map. In the encirclement planner, choose a visible enemy formation to study its roads home.',
      },
      {
        at: 7.52,
        heading: 'Recognize an incomplete ring',
        caption:
          'Choose Poznań Army. A partial operation means some exits are still open. You may have to move closer before trying to close the ring.',
      },
      {
        at: 16.52,
        heading: 'Look for the open route',
        caption:
          'Check the warnings. Even a strong attack on one road can leave an enemy supplied from a different direction.',
      },
      {
        at: 23.24,
        heading: 'Select the Katowice pocket',
        caption:
          'Now choose Kraków Army at Katowice. We want to cut the roads behind it, so the wings have different destinations.',
      },
      {
        at: 31.88,
        heading: 'Check both wings',
        caption:
          'Read the assigned formations and approaches. Changing a movement mode changes arrival timing and fatigue. Keep the suggested modes here.',
      },
      {
        at: 41,
        heading: 'Inspect the ring on the map',
        caption:
          'Select Show ring. Identify the target in the middle and follow each approach. Check who will protect the ground behind the wings.',
      },
      {
        at: 49.44,
        heading: 'Check the exit sectors',
        caption:
          'Check the exit sectors around Katowice. Each must stay closed. A breakthrough behind one wing can reopen the route.',
      },
      {
        at: 58.44,
        heading: 'Return to the plan',
        caption:
          'Return to the planner. Look over the departure times. A closer formation may wait so both columns arrive together.',
      },
      {
        at: 66.52,
        heading: 'Commit both wings',
        caption:
          'Issue the two timed orders. Each column still has to march and win its own battle. The ring is only planned at this point.',
      },
      {
        at: 74.64,
        heading: 'Track the operation',
        caption:
          'Watch the operation status. Scheduled means the orders exist. Check supply after capture and hold the roads until the pocket runs out of stores.',
      },
      {
        at: 84.28,
        heading: 'Change a failing operation',
        caption:
          'If a wing is in trouble, open Plans. Here we will recall one column before it reaches the enemy.',
      },
      {
        at: 91.08,
        heading: 'Recall one wing',
        caption:
          'Use Recall unengaged on that column. The other order stays in force. Recheck the remaining wing to avoid leaving it exposed.',
      },
      {
        at: 99.72,
        heading: 'Check the remaining order',
        caption:
          'One order remains. Either arrange support, or recall this column too. An incomplete ring still allows the enemy to draw supply.',
      },
    ],
    topics: ['encirclement', 'risks', 'supply', 'supply-roads'],
  },
  {
    id: 'front',
    title: 'Deploy a front and fall back',
    seconds: 83.52,
    chapters: [
      {
        at: 0,
        heading: 'Plan a defensive exit',
        caption:
          'Start with a halted, supplied army. Open Field orders. You can prepare a withdrawal while you still have a road out.',
      },
      {
        at: 8.48,
        heading: 'Choose a fallback sector',
        caption:
          'Under Defense in depth, choose a rear sector. The list checks whether it could still receive supply if the front falls.',
      },
      {
        at: 16.04,
        heading: 'Choose a morale threshold',
        caption:
          'Choose fifty-five percent for an earlier withdrawal. The rear guard needs time to disengage. Waiting too long risks a rout.',
      },
      {
        at: 24.52,
        heading: 'Prepare the withdrawal',
        caption:
          'Prepare withdrawal records the instruction. The army stays in place until it is defending and its morale crosses the threshold.',
      },
      {
        at: 32.24,
        heading: 'Review the standing order',
        caption:
          'Open Field orders to verify the fallback. An enemy that cuts the road can prevent your escape.',
      },
      {
        at: 38.6,
        heading: 'Switch to a line defense',
        caption:
          'Cancel the field order. Next we will spread the corps of this army along a front instead of keeping them in one sector.',
      },
      {
        at: 45.68,
        heading: 'Open the front planner',
        caption: 'Press Hold Front. Check the first sector. This example starts in Breslau.',
      },
      {
        at: 52.16,
        heading: 'Set the far end',
        caption:
          'Set Last sector to Gleiwitz. You can also use Pick ends on map to choose the two ends of a continuous friendly line.',
      },
      {
        at: 60.04,
        heading: 'Inspect the corps assignments',
        caption:
          'Read the corps and troop counts for each sector. Troops assigned farther away must march through Oppeln before covering Gleiwitz.',
      },
      {
        at: 68.16,
        heading: 'Deploy the line',
        caption:
          'Press Deploy front. Corps already in position dig in. The others move to their assigned sectors as the clock advances.',
      },
      {
        at: 76.48,
        heading: 'Watch for gaps',
        caption:
          'Unguarded means the troops have yet to arrive. Keep a reserve close enough to respond until the line is occupied.',
      },
    ],
    topics: ['defend', 'hold-front', 'theaters'],
  },
  {
    id: 'reserves',
    title: 'Train new formations',
    seconds: 97.4,
    chapters: [
      {
        at: 0,
        heading: 'Plan your reinforcements',
        caption:
          'Open War council, or press W. Start training before the battle so reserves have time to reach the front.',
      },
      {
        at: 6.64,
        heading: 'Find the training desk',
        caption:
          'Choose Raise forces. This creates a new formation from national reserves and commits factories during training.',
      },
      {
        at: 13.8,
        heading: 'Select a training ground',
        caption:
          'Select a capital or home depot. Keep a supply route open. If the site is captured or cut off, training is suspended.',
      },
      {
        at: 22.48,
        heading: 'Check the cost of an army',
        caption:
          'Select Army to see what a full field army needs. Check manpower, steel, industrial capacity and days of training.',
      },
      {
        at: 30.64,
        heading: 'Compare a corps',
        caption:
          'Select Corps for a smaller commitment. A corps can secure a road or reinforce a threatened sector without tying up as many recruits.',
      },
      {
        at: 38.68,
        heading: 'Choose equipment',
        caption:
          'Choose Armor. Mobile units are useful on open ground. Keep fuel in reserve for movement and combat, and send infantry with them.',
      },
      {
        at: 47.72,
        heading: 'Choose a division',
        caption:
          'For this example, select Division. Check that fifteen thousand troops and enough steel and factories are available.',
      },
      {
        at: 55.44,
        heading: 'Commit the resources',
        caption:
          'Select Begin training. This pays for the formation. Recruits become a field command only when their course finishes.',
      },
      {
        at: 63.48,
        heading: 'Read the training queue',
        caption:
          'Check the training site and days left. Keep supply at sixty percent or higher. An air raid can suspend the course.',
      },
      {
        at: 71.6,
        heading: 'Review the next week',
        caption:
          'Advance to weekly review. Resolve urgent reports if time stops early. Return to Raise forces to check the remaining training time.',
      },
      {
        at: 80.52,
        heading: 'Return to the queue',
        caption:
          'Open Raise forces again. Compare the remaining days. Once trained, select the new formation from the army list and issue Move / Attack.',
      },
      {
        at: 90,
        heading: 'Prepare for deployment',
        caption:
          'Protect the route from this depot to the front. Leave enough time for the new division to travel after its training is complete.',
      },
    ],
    topics: ['raise', 'mobilization', 'training', 'council', 'reinforce'],
  },
  {
    id: 'assembly',
    title: 'Time a joint assault',
    seconds: 104.4,
    chapters: [
      {
        at: 0,
        heading: 'Keep the columns together',
        caption:
          'Pause with Army Group South selected. Open Plans to coordinate a joint attack with a faster armored division.',
      },
      {
        at: 7.12,
        heading: 'Choose the objective',
        caption:
          'Set the objective to Poznań. The staff will work back from a common arrival time to schedule each departure.',
      },
      {
        at: 14.16,
        heading: 'Add the armored column',
        caption:
          'Assign Seventh Panzer Division. Two timed columns unlock the option to wait for each other at the objective.',
      },
      {
        at: 21.12,
        heading: 'Keep both arrivals timed',
        caption:
          'Leave both on Timed arrival. A reserve set to On contact only starts moving once the fighting begins.',
      },
      {
        at: 28.12,
        heading: 'Set a 24 hour limit',
        caption:
          'Choose Wait up to 24 hours for all. The countdown starts when the first column reaches its approach.',
      },
      {
        at: 34.96,
        heading: 'Check the launch conditions',
        caption:
          'Each column needs 40 percent supply, 45 percent morale and 25 percent equipment. Keep fatigue below 65 percent.',
      },
      {
        at: 44.12,
        heading: 'Support Army Group South',
        caption:
          'Choose Army Group South for artillery. Keep one batch of shells in stock until contact for three days of extra firepower.',
      },
      {
        at: 52.08,
        heading: 'Read the combined arms bonus',
        caption:
          'Check the combined arms estimate. Infantry and armor can fight together here. Poor supply can cost you that bonus.',
      },
      {
        at: 60.08,
        heading: 'Compare the departure times',
        caption:
          'Read each departure and check the condition of both columns. The shorter journey can start later and still arrive in time.',
      },
      {
        at: 67.44,
        heading: 'Issue the operation',
        caption:
          'Issue the operation. The staff keeps early arrivals on the friendly side of the line until the force is ready.',
      },
      {
        at: 74.32,
        heading: 'Read the standing order',
        caption:
          'Check the wait limit in Plans. If a column goes missing or the deadline expires, the staff calls off the joint attack.',
      },
      {
        at: 82.32,
        heading: 'Decide whether to break timing',
        caption:
          'Allow separate attacks lifts the hold. Only use it if the first column can handle the defenders alone.',
      },
      {
        at: 89.04,
        heading: 'Know when to call it off',
        caption:
          'Use Recall unengaged to pull out before contact if the roads become unsafe. Troops already fighting need separate orders.',
      },
      {
        at: 97,
        heading: 'Follow your columns',
        caption:
          'Choose Show routes to return to the map. Advance the clock and reopen Plans to check progress or investigate delays.',
      },
    ],
    topics: ['plans'],
  },
];
