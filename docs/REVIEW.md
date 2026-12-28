# Review sheet

Everything in the guide that still needs checking against the paper workshop manual
or on the vehicle. Made by `node tools/review.mjs`. Do not edit by hand: it is rewritten
each time the script runs.

- Faults and jobs loaded: 8
- Still marked "general knowledge - needs my review": 8
- Steps and options marked CHECK AGAINST MANUAL: 67
- Figures used and still unverified: 39 (of 42 listed in content/values.json)

How to clear an item:

1. Read the entry in the guide with the workshop manual open at the section named.
2. Correct the wording in the content file if it is wrong.
3. Type each figure into Verified values when that screen is built (stage 7). Until then
   every figure shows as UNVERIFIED.
4. When you are satisfied with an entry, change its status in `content/status.json` to `reviewed`.

## Fault 1: Head gasket failure

- File: `content/faults/head-gasket.json`
- Status: general knowledge - needs my review
- Note: Stage 5 draft from general knowledge. The repair outline follows the workshop manual cylinder head gasket procedure. Bush options are field practice, not from the manual.

### Causes

1. Gasket blown from a cylinder into a pushrod tube (usually no. 4) (bush fix given; 6 unverified figures)
2. Gasket leaking combustion gas into the coolant (bush fix given; 1 to check against the manual; 6 unverified figures)
3. Gasket leaking coolant into a cylinder (bush fix given; 1 to check against the manual; 6 unverified figures)
4. Gasket blown between two cylinders (bush fix given; 7 unverified figures)
5. Oil or coolant weeping at the head joint, engine otherwise healthy (bush fix given; 6 unverified figures)
6. Chuffing from an injector seat or the exhaust manifold, not the gasket (bush fix given; 1 to check against the manual; 1 unverified figure)
7. Oil and coolant mixing (no safe bush option; 6 unverified figures)
8. The head itself is cracked or warped (no safe bush option; 7 unverified figures)

### Marked CHECK AGAINST MANUAL

- Cause 2: Running with the cap loose is field practice, not a workshop manual procedure.
- Cause 3: This is field practice, not a workshop manual procedure.
- Cause 6: Which way up the washer goes, and the tightening figure, are in the manual.

### Figures used, all UNVERIFIED until you type them in

- Head gasket thickness grade (number of identification holes). Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Cylinder head face: maximum allowed warp. Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual
- How many times cylinder head bolts may be reused. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Cylinder head bolt tightening: torque, angle stages and sequence. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Rocker shaft fixings: torque and angle. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Valve (tappet) clearance, inlet and exhaust. Likely the Engine section: 'Valve clearances - check and adjust', or Engine tuning data
- Cylinder compression pressure and allowed difference between cylinders. Likely the Engine section: 'Cylinder compression test'
- Injector clamp nut torque. Likely the Fuel system section: 'Fuel injectors', or its torque values
- Cylinder head: maximum that may be machined off. Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual

## Fault 2: Cracked cylinder head after overheating

- File: `content/faults/cracked-head.json`
- Status: general knowledge - needs my review
- Note: Stage 5 draft from general knowledge. Head testing and machining are garage only. Bush options are field practice, not from the manual.

### Causes

1. Head cracked: combustion gas getting into the coolant (bush fix given; 2 to check against the manual; 2 unverified figures)
2. Head warped: a new gasket will not seal (no safe bush option; 2 to check against the manual; 3 unverified figures)
3. Head cracked: coolant getting into a cylinder (bush fix given; 2 to check against the manual; 2 unverified figures)
4. Only the gasket has failed: the head is sound (bush fix given; 6 unverified figures)
5. Whatever caused the overheat is still there (bush fix given)
6. Pistons or bores damaged by the overheat (bush fix given; 1 unverified figure)

### Marked CHECK AGAINST MANUAL

- Cause 1: Running with the cap loose is field practice, not a workshop manual procedure.
- Cause 1: Choosing the gasket grade after machining or with a different head is a measuring job. Follow the manual.
- Cause 2: Choosing the gasket grade after machining or with a different head is a measuring job. Follow the manual.
- Cause 2: There is no history for this engine
- Cause 3: This is field practice, not a workshop manual procedure.
- Cause 3: Choosing the gasket grade after machining or with a different head is a measuring job. Follow the manual.

### Figures used, all UNVERIFIED until you type them in

- Cylinder head: maximum that may be machined off. Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual
- Cylinder head bolt tightening: torque, angle stages and sequence. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Cylinder head face: maximum allowed warp. Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual
- Head gasket thickness grade (number of identification holes). Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- How many times cylinder head bolts may be reused. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Rocker shaft fixings: torque and angle. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Valve (tappet) clearance, inlet and exhaust. Likely the Engine section: 'Valve clearances - check and adjust', or Engine tuning data
- Cylinder compression pressure and allowed difference between cylinders. Likely the Engine section: 'Cylinder compression test'

## Fault 3: Timing drive: wear, misalignment or failure

- File: `content/faults/timing-drive.json`
- Status: general knowledge - needs my review
- Note: Stage 5 draft from general knowledge. Written for the Zeus gear conversion with no Zeus instructions to hand: everything about the gear case needs checking against the kit maker instructions. The belt entry is for reference only.

### Causes

1. The noise is from the auxiliary belt drive, not the timing drive (bush fix given; 1 to check against the manual)
2. Crankshaft pulley bolt working loose (bush fix given; 3 to check against the manual; 1 unverified figure)
3. Oil leaking from the timing case or the front crankshaft seal (bush fix given)
4. Timing gears worn, damaged or short of oil (bush fix given; 2 to check against the manual; 1 unverified figure)
5. Injection timing set wrongly after recent work (no safe bush option; 1 to check against the manual; 1 unverified figure)
6. Timing drive has failed: engine stopped suddenly (no safe bush option)
7. Standard timing belt worn or misaligned (not fitted to this vehicle) (no safe bush option; 2 to check against the manual; 1 unverified figure)

### Marked CHECK AGAINST MANUAL

- Cause 1: Where the spanner goes on the tensioner, and which way it turns, are in the manual.
- Cause 2: Locking the engine through the gearbox is field practice. The manual uses a holding tool.
- Cause 2: The fan coupling thread direction is in the manual. Check it before applying force.
- Cause 2: The manual uses a special tool to hold the crankshaft, and the figure is high.
- Cause 4: Timing gears worn, damaged or short of oil
- Cause 4: The noise is loudest at the rocker cover, not the timing case
- Cause 5: Injection timing set wrongly after recent work
- Cause 7: Standard timing belt worn or misaligned (not fitted to this vehicle)
- Cause 7: I am not sure what is fitted to my engine

### Figures used, all UNVERIFIED until you type them in

- Crankshaft pulley bolt torque. Likely the Engine section: 'Crankshaft pulley', or its torque values
- Valve (tappet) clearance, inlet and exhaust. Likely the Engine section: 'Valve clearances - check and adjust', or Engine tuning data
- Injection pump timing setting and method. Likely the Fuel system section (injection pump) and the Engine section ('Camshaft drive belt')
- Timing belt change interval (standard engine only). Likely the Maintenance section: service schedule

## Fault 4: Hard starting and air in the fuel system

- File: `content/faults/air-in-fuel.json`
- Status: general knowledge - needs my review
- Note: Draft written to test the diagnosis engine. Stuck branches and explanation layers added in stage 4, also from general knowledge.

### Causes

1. Main tank low or empty (bush fix given; 1 to check against the manual)
2. Air being drawn into the fuel line (bush fix given; 1 to check against the manual)
3. Fuel filter blocked, or water in the fuel (bush fix given)
4. Stop solenoid not opening (bush fix given; 2 to check against the manual; 1 unverified figure)
5. Injector leak-off pipes perished (bush fix given; 1 unverified figure)
6. Glow plugs not heating (bush fix given; 1 to check against the manual; 1 unverified figure)
7. Engine cranking too slowly to fire (bush fix given)
8. Injection pump worn (bush fix given; 1 to check against the manual)
9. Lift pump weak or failed (no safe bush option; 1 to check against the manual)

### Marked CHECK AGAINST MANUAL

- Cause 1: If it will not start after several tries, the injection pump itself has air in it. The manual gives the full bleed procedure, including loosening the...
- Cause 2: Feed the lift pump from a can, to split the problem in two
- Cause 4: Stop solenoid not opening
- Cause 4: If the solenoid itself has failed, fit the spare. Clean around it first so no dirt falls into the pump. Tighten to the manual figure (Stop solenoid t...
- Cause 6: Every plug passes, but cold starting is still poor
- Cause 8: Injection pump worn
- Cause 9: I cannot judge what a strong spurt is

### Figures used, all UNVERIFIED until you type them in

- Stop solenoid tightening torque. Likely section 19, Fuel system (injection pump), or section 06, Torque values
- Injector leak-off pipe part number. Parts catalogue, fuel injection section. Not in the workshop manual
- Glow plug resistance when good. Likely section 19, Fuel system (glow plugs), or section 86, Electrical

## Fault 5: Failing lift pump

- File: `content/faults/lift-pump.json`
- Status: general knowledge - needs my review
- Note: Draft written to test the diagnosis engine. Stuck branches and explanation layers added in stage 4, also from general knowledge.

### Causes

1. Lift pump worn: low fuel delivery (bush fix given; 4 to check against the manual; 1 unverified figure)
2. Lift pump diaphragm split: diesel leaking into the engine oil (bush fix given; 1 unverified figure)
3. Lift pump leaking on the outside (bush fix given; 1 to check against the manual; 1 unverified figure)
4. Blocked fuel filter, not the pump (no safe bush option)
5. Boost leak or turbo fault, not fuel (bush fix given)

### Marked CHECK AGAINST MANUAL

- Cause 1: Lift pump worn: low fuel delivery
- Cause 1: This bypass is common field practice, not a procedure from the workshop manual.
- Cause 1: Fit the new pump with a new gasket. Make sure its arm sits on the correct side of the cam. Tighten the fixings evenly to the manual figure (Lift pump...
- Cause 1: I cannot judge what a strong spurt is
- Cause 3: Oil at the joint between the pump and the block

### Figures used, all UNVERIFIED until you type them in

- Lift pump fixing torque. Likely section 19, Fuel system (lift pump), or section 06, Torque values
- Engine oil capacity with filter. Likely section 09, Lubricants, fluids and capacities

## Job 1: Engine oil and filter

- File: `content/jobs/engine-oil.json`
- Status: general knowledge - needs my review
- Note: Stage 5 draft. Step order follows the workshop manual: renew engine oil and filter. The oil filter position and anything about the Zeus gear case need checking on the vehicle.
- Manual section: Likely the Maintenance section: 'Renew engine oil and filter'. Grade and capacity are in the Lubricants, fluids and capacities section.

### Steps

1. Park level and make safe (1 unverified figure)
2. Find the drain plug, filter, dipstick and filler (3 to check against the manual; 1 unverified figure)
3. Warm the oil
4. Disconnect the starter battery
5. Open the filler cap and check the plug moves
6. Drain the old oil (2 to check against the manual; 1 unverified figure)
7. Look at the old oil and the plug
8. Refit the drain plug (1 to check against the manual; 1 unverified figure)
9. Remove the old oil filter
10. Clean the filter seat
11. Fit the new oil filter (2 to check against the manual; 1 unverified figure)
12. Fill with new oil (2 to check against the manual; 2 unverified figures)
13. Start the engine and check for leaks (1 unverified figure)
14. Recheck the level
15. Clean up and record it (1 unverified figure)

### Marked CHECK AGAINST MANUAL

- Step 2: Find the drain plug, filter, dipstick and filler
- Step 2: The new filter does not match the old one
- Step 2: I cannot find the oil filter
- Step 6: Drain the old oil
- Step 6: I am not sure the Zeus gear case has drained
- Step 8: Refit the drain plug
- Step 11: Fit the new oil filter
- Step 11: The filter has no instructions printed on it
- Step 12: Fill with new oil
- Step 12: The correct grade is not sold here

### Figures used, all UNVERIFIED until you type them in

- Engine oil capacity with filter. Likely section 09, Lubricants, fluids and capacities
- Oil filter part number. Parts catalogue, engine lubrication section. Not in the workshop manual
- Sump drain plug torque. Likely the Maintenance section: 'Renew engine oil and filter'
- Oil filter: how far to tighten by hand after the seal touches. Likely the Maintenance section: 'Renew engine oil and filter'. Often printed on the filter as well
- Engine oil grade and specification. Likely the Lubricants, fluids and capacities section: recommended lubricants
- Engine oil and filter change interval. Likely the Maintenance section: service schedule and special operating conditions

## Job 2: Fuel filter, water drain and fuel system bleed

- File: `content/jobs/fuel-filter-bleed.json`
- Status: general knowledge - needs my review
- Note: Draft written to test the guided walkthrough. Based on the workshop manual procedure for the fuel filter and priming. Stuck branches and explanation layers added in stage 4, also from general knowledge.
- Manual section: Likely section 19, Fuel system: 'Fuel filter element' and 'Priming the fuel system'. The water drain and the sedimenter are likely in section 10, Maintenance.

### Steps

1. Make the vehicle safe
2. Find the filter, the bleed screw and the lift pump (2 to check against the manual)
3. Drain water from the filter
4. Drain the sedimenter, if one is fitted (2 to check against the manual)
5. Clean around the filter head
6. Unscrew the old filter (1 to check against the manual)
7. Get the new filter ready (1 to check against the manual)
8. Screw the new filter on (1 unverified figure)
9. Loosen the bleed screw (1 to check against the manual)
10. Pump fuel through with the lift pump lever (1 to check against the manual)
11. Tighten the bleed screw while fuel is still coming out
12. Start the engine
13. If it will not start: bleed at the injection pump (2 to check against the manual; 1 unverified figure)
14. Last resort: bleed at the injectors (1 to check against the manual; 1 unverified figure)
15. Check for leaks with the engine running
16. Clean up and write it down

### Marked CHECK AGAINST MANUAL

- Step 2: Find the filter, the bleed screw and the lift pump
- Step 2: The filter is not where the step says
- Step 4: Drain the sedimenter, if one is fitted
- Step 4: The bowl weeps after the plug is tightened
- Step 6: A threaded tube came out of the head with the filter
- Step 7: Get the new filter ready
- Step 9: Leave the screw alone and bleed at the next joint along
- Step 10: The lever feels dead: turn the engine
- Step 13: If it will not start: bleed at the injection pump
- Step 13: I am not sure which bolt is the inlet
- Step 14: Last resort: bleed at the injectors

### Figures used, all UNVERIFIED until you type them in

- Fuel filter: how far to tighten after the seal touches. Likely section 19, Fuel system (fuel filter element). Often printed on the filter itself
- Injection pump fuel inlet banjo bolt torque. Likely section 19, Fuel system (injection pump), or section 06, Torque values
- Injector pipe union torque. Likely section 19, Fuel system (injectors and pipes), or section 06, Torque values
- Fuel filter part number. Parts catalogue, fuel system section. Not in the workshop manual

## Job 3: Front wheel bearing replacement and hub adjustment

- File: `content/jobs/front-wheel-bearing.json`
- Status: general knowledge - needs my review
- Note: Stage 5 draft. Step order follows the workshop manual front hub remove, overhaul and refit procedures for the two-nut hub. Confirm the hub nut type and the swivel housing lubricant on the vehicle.
- Manual section: Likely the Front axle and final drive section: 'Front hub assembly' (remove and refit) and 'Front hub' (overhaul). The swivel housing is under 'Swivel pin housing' in the same section.

### Steps

1. Park, chock and loosen the wheel nuts
2. Jack up and support on a stand
3. Check for play before taking anything apart (1 to check against the manual; 1 unverified figure)
4. Remove the wheel
5. Remove the brake caliper and hang it up
6. Remove the dust cap, circlip and shims (1 to check against the manual)
7. Remove the driving member
8. Remove the hub nuts (2 to check against the manual)
9. Pull the hub off
10. Clean and inspect the stub axle (1 to check against the manual)
11. Check the swivel housing and its seal (3 to check against the manual; 1 unverified figure)
12. Remove the old bearings, seal and races
13. Clean and inspect the hub and bearings
14. Fit the new races
15. Pack the bearings with grease
16. Fit the inner bearing and the new seal (2 to check against the manual)
17. Refit the hub
18. Adjust the bearing (1 to check against the manual; 4 unverified figures)
19. Fit the lock washer and locknut (1 to check against the manual; 1 unverified figure)
20. Refit the driving member, shims and circlip (2 to check against the manual; 2 unverified figures)
21. Refit the brake caliper (1 to check against the manual; 1 unverified figure)
22. Refit the wheel and lower the vehicle (1 unverified figure)
23. Road test and recheck

### Marked CHECK AGAINST MANUAL

- Step 3: The play is still there with the brake applied
- Step 6: There is no circlip, only a cap
- Step 8: Remove the hub nuts
- Step 8: There is one nut, staked into a groove, with a spacer tube behind it
- Step 10: Oil is coming out of the stub axle round the drive shaft
- Step 11: Check the swivel housing and its seal
- Step 11: The seal is leaking and the housing is low
- Step 11: There are no plugs on the housing
- Step 16: Fit the inner bearing and the new seal
- Step 16: I am not sure which way round the seal goes
- Step 18: Adjust the bearing
- Step 19: Fit the lock washer and locknut
- Step 20: Refit the driving member, shims and circlip
- Step 20: New bearings or a different driving member have been fitted, so the old shims may not be right
- Step 21: Refit the brake caliper
- Whole entry: What I find does not match these steps

### Figures used, all UNVERIFIED until you type them in

- Swivel pin bearing preload (pull to turn the housing, measured with a spring balance). Likely the Front axle and final drive section: 'Swivel pin housing' overhaul
- Swivel pin housing: oil or one-shot grease, and quantity. Likely the Maintenance section: 'Renew swivel pin housing oil', and Lubricants, fluids and capacities
- Hub adjusting nut: first tightening, to seat the bearings. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Hub adjusting nut: how far to back off after seating. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Hub adjusting nut: final setting torque. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Hub bearing end float. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Hub locknut torque. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Hub driving member (drive flange) bolt torque. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Front drive shaft end play at the driving member. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values
- Front brake caliper bolt torque. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values, or the Brakes section
- Road wheel nut torque. Likely the Front axle and final drive section: 'Front hub assembly', or its torque values. Differs between steel, alloy and heavy duty wheels
- Hub wheel bearing part number. Parts catalogue, front axle section. Not in the workshop manual
- Hub grease seal part number. Parts catalogue, front axle section. Not in the workshop manual

