# Review sheet

Everything in the guide that still needs checking against the paper workshop manual
or on the vehicle. Made by `node tools/review.mjs`. Do not edit by hand: it is rewritten
each time the script runs.

- Faults and jobs loaded: 25
- Still marked "general knowledge - needs my review": 25
- Steps and options marked CHECK AGAINST MANUAL: 254
- Figures used and still unverified: 91 (of 95 listed in content/values.json)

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

## Fault 6: Injection pump leaks, wear and stop solenoid faults

- File: `content/faults/injection-pump.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. The pump removal notes follow the workshop manual fuel injection pump procedure, which assumes a timing belt. Removing the solenoid plunger, the water test for a worn pump and the blow test for the boost diaphragm are field practice, not from the manual.

### Causes

1. Stop solenoid has no power: wire, connector or supply fault (bush fix given; 1 to check against the manual)
2. Stop solenoid failed, or its plunger stuck shut (bush fix given; 1 unverified figure)
3. Engine will not stop with the key: solenoid stuck open or still powered (bush fix given; 1 to check against the manual; 1 unverified figure)
4. Diesel leaking from the pump: throttle shaft seal, top cover or a pipe joint (bush fix given; 1 to check against the manual; 2 unverified figures)
5. Pump drive shaft seal leaking diesel into the engine oil (bush fix given; 2 to check against the manual; 1 unverified figure)
6. Pump worn inside: hard hot starting, low power, uneven idle (bush fix given; 1 to check against the manual; 1 unverified figure)
7. Boost control on the pump not working: signal pipe off or diaphragm split (bush fix given; 3 to check against the manual; 2 unverified figures)
8. Idle speed wrong, or throttle cable out of adjustment (bush fix given; 1 to check against the manual; 1 unverified figure)

### Marked CHECK AGAINST MANUAL

- Cause 1: If the wire is sound, check the supply at the ignition switch and at any immobiliser or alarm unit wired into this circuit. The wiring diagram is in...
- Cause 3: Wiring fault: check the ignition switch, any accessories joined to the ignition feed, and the charge warning light and alternator circuit. This vehic...
- Cause 4: Pump seals: the pump comes off for resealing by a specialist. Removing and refitting it needs the timing locked with the special tools in the Fuel sy...
- Cause 5: Pump drive shaft seal leaking diesel into the engine oil
- Cause 5: Remove the injection pump with the timing locked. The procedure in the Fuel system section is written for the timing belt. This engine has Zeus gears...
- Cause 6: Remove the pump with the timing locked, as in the Fuel system section: Fuel injection pump. That procedure assumes the timing belt. Get the Zeus inst...
- Cause 7: Boost control on the pump not working: signal pipe off or diaphragm split
- Cause 7: If you can remove the pipe at the pump end, blow gently into the housing by mouth through a clean tube. It should hold: no air should pass. This is f...
- Cause 7: Diaphragm: specialist work. If it must be opened, the position of the diaphragm and its pin has to be marked exactly before it is lifted, or the fuel...
- Cause 8: Set the idle speed at the idle stop screw with the engine warm: the manual figure (Engine idle speed, warm). Follow the Fuel system section: Low and...

### Figures used, all UNVERIFIED until you type them in

- Stop solenoid tightening torque. Likely section 19, Fuel system (injection pump), or section 06, Torque values
- Injection pump fuel inlet banjo bolt torque. Likely section 19, Fuel system (injection pump), or section 06, Torque values
- Injector pipe union torque. Likely section 19, Fuel system (injectors and pipes), or section 06, Torque values
- Injection pump timing setting and method. Likely the Fuel system section (injection pump) and the Engine section ('Camshaft drive belt')
- Boost signal pipe banjo bolt torque at the injection pump. Likely the Fuel system section: 'Fuel injection pump'
- Turbocharger boost pressure at the test point. Likely the Fuel system section: 'Turbocharger boost pressure - check', and Engine tuning data
- Engine idle speed, warm. Likely Engine tuning data, and the Fuel system section: 'Low and high idle speed adjustment'

## Fault 7: Glow plug faults and cold-start white smoke

- File: `content/faults/glow-plugs.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Plug removal follows the workshop manual heater plugs procedure. Testing plugs with a test light, powering the plugs by hand and starting without them are field practice, not from the manual.

### Causes

1. One or more glow plugs burnt out (bush fix given; 3 unverified figures)
2. Glow plug feed wire or link wire loose, corroded or broken (bush fix given)
3. Glow plug timer, relay or its supply failed: no power to the plugs (bush fix given; 3 to check against the manual; 1 unverified figure)
4. Glow plug warning lamp failed, but the plugs still work (bush fix given; 1 to check against the manual)
5. Glow plugs staying powered: timer or relay stuck on (bush fix given; 1 to check against the manual)
6. White smoke that carries on when warm: not a glow plug fault (no safe bush option)

### Marked CHECK AGAINST MANUAL

- Cause 3: Find the timer unit and its fuse or fusible link, and check the fuse. The location is given in the Fuel system section: Heater plug control unit, and...
- Cause 3: Connect the fused cable from the battery positive terminal to the no. 4 plug terminal for a counted time, then take it off: the manual figure (How lo...
- Cause 3: Check for battery voltage at the timer supply terminal, and for output on the heavy wire to the plugs when the ignition is switched on. Follow the wi...
- Cause 4: Remove the warning lamp panel as in the Instruments or Electrical section: Warning lamp assembly.
- Cause 5: Renew the timer unit. See the Fuel system section: Heater plug control unit.

### Figures used, all UNVERIFIED until you type them in

- Glow plug resistance when good. Likely section 19, Fuel system (glow plugs), or section 86, Electrical
- Glow plug (heater plug) tightening torque. Likely the Fuel system section: 'Heater plugs'
- Rocker cover breather valve bolt torque. Likely the Fuel system section: 'Heater plugs' (the breather valve comes off to reach no. 3)
- How long the glow plugs are powered before a cold start. Likely the Fuel system section: 'Description' and 'Operation', or the Electrical section

## Fault 8: Dribbling injectors and black smoke

- File: `content/faults/injectors.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Injector removal and refitting follow the workshop manual fuel injectors procedure. Slackening unions at idle to find a poor cylinder, softening a used copper washer and blowing out an air filter are field practice, not from the manual.

### Causes

1. Air filter blocked with dust (bush fix given; 1 unverified figure)
2. Injector worn or dirty: dribbling instead of spraying (bush fix given; 1 to check against the manual; 5 unverified figures)
3. Injector stuck open or nozzle tip damaged: one cylinder flooded with fuel (no safe bush option; 1 unverified figure)
4. Injector not sealing in the head: blowing past its washer (bush fix given; 2 to check against the manual; 4 unverified figures)
5. Steel injector pipe or union leaking fuel (no safe bush option; 1 unverified figure)
6. Boost hose off or split: fuel but not enough air (bush fix given)
7. More fuel than air under load: altitude, overloading or pump settings altered (bush fix given)
8. Dirty, watery or contaminated fuel (bush fix given)

### Marked CHECK AGAINST MANUAL

- Cause 2: With a spanner held at arm's length, slacken that union about half a turn, enough for fuel to weep into the rag, then tighten it again. Keep your han...
- Cause 4: Injector not sealing in the head: blowing past its washer
- Cause 4: No new sealing washer

### Figures used, all UNVERIFIED until you type them in

- Air cleaner element part number. Parts catalogue. Not in the workshop manual
- Injector pipe union torque. Likely section 19, Fuel system (injectors and pipes), or section 06, Torque values
- Injector opening pressure. Likely Engine tuning data. Set and tested only by a diesel injection specialist
- Injector copper sealing washer part number. Parts catalogue, fuel system section. Not in the workshop manual
- Injector clamp nut torque. Likely the Fuel system section: 'Fuel injectors', or its torque values
- Injector spill return (leak-off) banjo bolt torque. Likely the Fuel system section: 'Fuel injectors'

## Fault 9: Turbo failure and boost or intercooler hose leaks

- File: `content/faults/turbo-boost.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Intercooler removal and flushing follow the workshop manual. The boost pressure check page could not be read, so it is referenced by name only. Turbo shaft play checks, sealant patches, taped hoses and driving on a seized turbo are field practice, not from the manual.

### Causes

1. Boost hose blown off, loose or split (bush fix given)
2. Intercooler leaking or blocked (bush fix given; 4 to check against the manual)
3. Wastegate or its actuator stuck, disconnected or leaking (bush fix given; 1 to check against the manual; 1 unverified figure)
4. Turbo bearings or oil seals worn: oil passing into the intake or exhaust (bush fix given; 1 to check against the manual; 2 unverified figures)
5. Turbo seized or wheel damaged: no boost at all (bush fix given; 2 to check against the manual)
6. Engine racing on its own oil: turbo seal failure or oil in the intake (no safe bush option)
7. Oil film in the boost hoses from the crankcase breather (bush fix given; 1 unverified figure)
8. Exhaust leaking before the turbo: manifold or turbo joint blowing (bush fix given; 1 to check against the manual; 2 unverified figures)

### Marked CHECK AGAINST MANUAL

- Cause 2: Intercooler leaking or blocked
- Cause 2: Remove the intercooler as in the Fuel system section: Intercooler. It lifts out after the top hose, bottom hose and the radiator top cover are releas...
- Cause 2: Flush as in the Maintenance section: Flush diesel intercooler. The cleaning fluid must be fully dried out before the engine is run.
- Cause 2: No replacement intercooler
- Cause 3: Check the boost pressure with a gauge teed into the pipe to the injection pump, under load: the manual figure (Turbocharger boost pressure at the tes...
- Cause 4: Drain and flush the intercooler and hoses of oil as in the Maintenance section: Flush diesel intercooler. Oil left there can make the engine race aft...
- Cause 5: Turbo seized or wheel damaged: no boost at all
- Cause 5: No replacement turbo
- Cause 8: Follow the Manifold and exhaust system section: Exhaust manifold, for the order of removal and the gasket direction.

### Figures used, all UNVERIFIED until you type them in

- Turbocharger boost pressure at the test point. Likely the Fuel system section: 'Turbocharger boost pressure - check', and Engine tuning data
- Turbocharger shaft play limits, side to side and end to end. Likely the engine overhaul manual, or the turbocharger maker data. May not be in the workshop manual
- Turbocharger to exhaust manifold nut torque. Likely the Manifold and exhaust system section
- Rocker cover breather valve bolt torque. Likely the Fuel system section: 'Heater plugs' (the breather valve comes off to reach no. 3)
- Inlet and exhaust manifold nut torque. Likely the Manifold and exhaust system section: 'Manifolds and gasket'

## Fault 10: Top-end oil leaks: rocker cover, valve stem caps and manifold gasket

- File: `content/faults/top-end-oil-leaks.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. The breather valve cleaning follows the workshop manual, and the warning about loose rockers comes from the manual valve clearance procedure. How the rocker cover and rocker shaft come off was not read from the manual and needs checking. Resealing an old gasket and resetting a worn cap are field practice.

### Causes

1. Rocker cover gasket hardened or out of place (bush fix given; 2 to check against the manual; 1 unverified figure)
2. Rocker cover fixing seals or oil filler cap seal leaking (bush fix given; 1 unverified figure)
3. Breather valve seal or hoses leaking on the rocker cover (bush fix given; 1 to check against the manual; 1 unverified figure)
4. Manifold gasket leaking: oily soot on the side of the head (bush fix given; 1 to check against the manual; 1 unverified figure)
5. Valve stem caps worn or cracked: ticking from under the rocker cover (bush fix given; 4 to check against the manual; 3 unverified figures)
6. Valve stem oil seals worn: puff of blue smoke at start-up (bush fix given; 1 to check against the manual)
7. Pressure inside the engine forcing oil out of several joints (bush fix given; 2 to check against the manual; 1 unverified figure)

### Marked CHECK AGAINST MANUAL

- Cause 1: Take off whatever lies across the cover: the breather hoses, and the insulation pad if one is fitted. See the Engine section: Cylinder head gasket, w...
- Cause 1: No new gasket
- Cause 3: Follow the Maintenance section: Clean engine breather filter. Disconnect the top hose, remove the single bolt, ease the valve out of the cover and di...
- Cause 4: Follow the Manifold and exhaust system section: Induction and exhaust manifold gasket. The turbo comes away with the exhaust manifold.
- Cause 5: Valve stem caps worn or cracked: ticking from under the rocker cover
- Cause 5: Reach the caps as the manual directs. In the Engine section the rocker shaft is removed as part of the cylinder head gasket procedure: slacken its fi...
- Cause 5: Set every valve clearance in the order the manual gives: the manual figure (Valve (tappet) clearance, inlet and exhaust), locknuts to the manual figu...
- Cause 5: No new caps
- Cause 6: This is done with the cylinder head off, or with a tool that holds the valves up while the springs are removed. See the engine overhaul manual.
- Cause 7: Clean the breather valve as in the Maintenance section: Clean engine breather filter. Fit a new sealing ring.
- Cause 7: If fumes remain heavy, test the compression: the manual figure (Cylinder compression pressure and allowed difference between cylinders). See the Engi...

### Figures used, all UNVERIFIED until you type them in

- Rocker cover fixing torque. Likely the Engine section: 'Cylinder head gasket' or 'Valve clearances', or Engine torque values
- Rocker cover breather valve bolt torque. Likely the Fuel system section: 'Heater plugs' (the breather valve comes off to reach no. 3)
- Inlet and exhaust manifold nut torque. Likely the Manifold and exhaust system section: 'Manifolds and gasket'
- Valve (tappet) clearance, inlet and exhaust. Likely the Engine section: 'Valve clearances - check and adjust', or Engine tuning data
- Rocker shaft fixings: torque and angle. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section
- Tappet (valve adjuster) locknut torque. Likely the Engine section: 'Valve clearances - check and adjust'
- Cylinder compression pressure and allowed difference between cylinders. Likely the Engine section: 'Cylinder compression test'

## Fault 11: Overheating: fan coupling, radiator, thermostat, water pump and head gasket

- File: `content/faults/overheating.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Thermostat, viscous coupling and radiator removal follow the workshop manual. The fan drag test, feeling a radiator for cold patches, the gauge wire test, running without a thermostat, back-flushing and the driving advice are field practice, not from the manual.

### Causes

1. Coolant level low, or air trapped after a refill (bush fix given; 1 to check against the manual; 1 unverified figure)
2. Radiator or intercooler fins blocked with mud, seeds or insects (bush fix given; 1 to check against the manual)
3. Viscous fan coupling failed: fan not pulling when hot (bush fix given; 3 to check against the manual; 1 unverified figure)
4. Thermostat stuck closed (bush fix given; 2 to check against the manual; 2 unverified figures)
5. Thermostat stuck open or missing: slow to warm up (bush fix given; 1 to check against the manual; 1 unverified figure)
6. Expansion tank cap not holding pressure (bush fix given; 1 unverified figure)
7. Radiator blocked inside with scale or silt (bush fix given; 3 to check against the manual)
8. Nothing broken: load, heat and slow going beyond what the cooling can shed (bush fix given)
9. Temperature gauge or sender reading wrongly (bush fix given; 4 to check against the manual)
10. Water pump leaking or its bearing failing (bush fix given)
11. Auxiliary belt slipping, loose or off: water pump not turning (no safe bush option)
12. Head gasket or cracked head pushing gas into the coolant (no safe bush option)

### Marked CHECK AGAINST MANUAL

- Cause 1: Top up and bleed the air out in the order given in the job Coolant change, hose check and glow plug test. The manual order is: fill through the expan...
- Cause 2: If the gap between the cores is packed, lift out the radiator and intercooler assembly as in the Cooling system section: Radiator.
- Cause 3: Viscous fan coupling failed: fan not pulling when hot
- Cause 3: Follow the Cooling system section: Viscous coupling and fan. The coupling has a left-hand thread: it undoes clockwise seen from the front. The manual...
- Cause 3: Nothing to hold the pulley while the coupling is undone
- Cause 4: Follow the Cooling system section: Thermostat. Drain part of the coolant into a clean container, until the level is below the thermostat housing.
- Cause 4: No spare thermostat
- Cause 5: Follow the Cooling system section: Thermostat, as described under Thermostat stuck closed.
- Cause 7: Radiator blocked inside with scale or silt
- Cause 7: Follow the Cooling system section: Radiator. The radiator and intercooler lift out together. The engine oil cooler is part of the radiator, so its tw...
- Cause 7: No new radiator
- Cause 9: Temperature gauge or sender reading wrongly
- Cause 9: Pull the wire off the sender with the key on and note what the gauge does, then touch the wire to clean engine metal and note again. On most gauges o...
- Cause 9: Match the sender to the gauge. You carry two types, one green and one black. Check which fits the gauge circuit before fitting. See the Instruments s...
- Cause 9: The gauge and the fuel gauge both misbehave together

### Figures used, all UNVERIFIED until you type them in

- Coolant level in the expansion tank, cold. Likely the Cooling system section: 'Drain and refill cooling system', and the Maintenance section
- Viscous fan coupling tightening torque (left-hand thread). Likely the Cooling system section: 'Viscous coupling and fan'
- Thermostat outlet elbow bolt torque. Likely the Cooling system section: 'Thermostat'
- Temperature at which the thermostat starts to open. Likely the Cooling system section: 'Thermostat'
- Expansion tank cap pressure rating. Likely the Cooling system section, or General specification data. Often stamped on the cap

## Fault 12: Water pump and P-gasket coolant leaks

- File: `content/faults/water-pump-p-gasket.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Water pump and auxiliary mounting bracket removal follow the workshop manual. Which side each part sits on was not stated, so that it can be checked on the vehicle. Slackening the cap to lower pressure, taped hoses, sealant patches and by-passing the heater are field practice, not from the manual.

### Causes

1. Hose or clip leaking near the pump, not the pump itself (bush fix given; 2 to check against the manual)
2. Water pump seal worn: drip from the hole under the pump shaft (bush fix given; 3 to check against the manual; 3 unverified figures)
3. Water pump bearing failing: rumble and a pulley that rocks (bush fix given)
4. P-gasket leaking: joint between the pump bracket and the cylinder block (bush fix given; 8 to check against the manual; 4 unverified figures)
5. Water pump to bracket joint weeping, or its bolts loose (bush fix given; 1 unverified figure)
6. Thermostat housing, its plug or the radiator plug leaking (bush fix given; 2 to check against the manual; 1 unverified figure)
7. Radiator leaking at the core or a seam (bush fix given; 3 to check against the manual)

### Marked CHECK AGAINST MANUAL

- Cause 1: The hose is split and there is no spare
- Cause 1: The coolant is at the back of the engine or in the footwell
- Cause 2: Follow the Cooling system section: Water pump. Remove the radiator top hose and the intercooler top hose.
- Cause 2: Remove the belt tensioner, and disconnect the hose at the heater rail, as the manual directs.
- Cause 2: Undo the water pump bolts. The manual gives eight, three of which pass through into the cylinder block. Lay them out in the pattern they came from.
- Cause 4: P-gasket leaking: joint between the pump bracket and the cylinder block
- Cause 4: Follow the Cooling system section: Auxiliary mounting bracket and gasket. Remove the top hoses, the viscous fan and the fan cowl.
- Cause 4: Take off the power steering pump pulley, unbolt the pump bracket and lower the pump with its pipes still connected. Do not open the steering fluid pi...
- Cause 4: Remove the alternator. Yours is an uprated unit, so its mounting and wiring may differ from the manual. Label each wire.
- Cause 4: Undo the bracket fixings. The manual gives five bolts, one with a nut, and one separate nut. Withdraw the bracket with the water pump still on it.
- Cause 4: Fit the new gasket dry. The manual uses two guide studs to hold the gasket in line while the bracket goes on: the manual figure (Auxiliary mounting b...
- Cause 4: Nothing to hold the fan pulley while the fan is undone
- Cause 4: The bracket face is badly pitted where the gasket sits
- Cause 6: For the housing joint: follow the Cooling system section: Thermostat. Fit a new gasket: the manual figure (Thermostat outlet elbow bolt torque).
- Cause 6: The radiator plug is cracked and there is no spare
- Cause 7: Radiator leaking at the core or a seam
- Cause 7: Follow the Cooling system section: Radiator. The radiator and intercooler lift out together, and the engine oil cooler pipes have to be disconnected...
- Cause 7: No new radiator

### Figures used, all UNVERIFIED until you type them in

- Water pump fixing bolt torque. Likely the Cooling system section: 'Water pump'
- Water pump and power steering pump pulley bolt torque. Likely the Cooling system section: 'Water pump'
- Auxiliary belt tensioner fixing nut torque. Likely the Cooling system section: 'Water pump' and 'Auxiliary mounting bracket and gasket'
- Auxiliary mounting bracket (P-gasket) bolt and nut torque. Likely the Cooling system section: 'Auxiliary mounting bracket and gasket'
- Viscous fan coupling tightening torque (left-hand thread). Likely the Cooling system section: 'Viscous coupling and fan'
- Thermostat outlet elbow bolt torque. Likely the Cooling system section: 'Thermostat'

## Fault 13: Vacuum pump failure

- File: `content/faults/vacuum-pump.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Vacuum pump and servo non-return valve removal follow the workshop manual. Which side of the engine the pump sits on was not stated. The thumb suction test, the servo tests, the listening stick, taped hoses and binding a loose pump body are field practice, not from the manual. The servo removal page was not read.

### Causes

1. Vacuum hose split, perished or loose between the pump and the servo (bush fix given; 1 to check against the manual)
2. Servo non-return valve or its grommet leaking (bush fix given; 3 to check against the manual)
3. Vacuum pump worn: not enough suction (bush fix given; 5 to check against the manual; 1 unverified figure)
4. Oil leaking from the vacuum pump joint or body (bush fix given; 1 to check against the manual; 1 unverified figure)
5. Vacuum pump knocking: body working loose or plunger worn (bush fix given; 2 to check against the manual)
6. Brake servo leaking inside (bush fix given; 2 to check against the manual)
7. Servo working: hard pedal comes from the brakes themselves (bush fix given)

### Marked CHECK AGAINST MANUAL

- Cause 1: No new vacuum hose
- Cause 2: Servo non-return valve or its grommet leaking
- Cause 2: Follow the Brakes section: Servo non-return valve. Pull the hose off the valve.
- Cause 2: The grommet is cracked and there is no spare
- Cause 3: Vacuum pump worn: not enough suction
- Cause 3: Follow the Brakes section: Vacuum pump. The manual first sets the engine to top dead centre on number one cylinder, so that the cam is not pressing o...
- Cause 3: Undo the bolt that holds the support strut to the pump, then the pump bolts. The manual gives six. Slacken them evenly, a little at a time, so that t...
- Cause 3: You cannot set the engine to top dead centre
- Cause 3: No gasket maker left
- Cause 4: No gasket maker left
- Cause 5: No new pump and the body is loose
- Cause 5: No gasket maker left
- Cause 6: Brake servo leaking inside
- Cause 6: Follow the Brakes section: Servo unit. The master cylinder is unbolted from the servo, and the servo is unbolted from the pedal box.

### Figures used, all UNVERIFIED until you type them in

- Brake vacuum pump fixing bolt torque. Likely the Brakes section: 'Vacuum pump'

## Fault 14: Auxiliary belt squeal and tensioner bearing noise

- File: `content/faults/aux-belt.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. The tensioner wear marks, releasing the tensioner with a ring spanner and the tensioner fixing follow the workshop manual. Regreasing a sealed bearing, freeing the tensioner pivot, washing a belt and spacing a pulley are field practice, not from the manual. The belt route is not described: photograph yours.

### Causes

1. Auxiliary belt worn, glazed or stretched (bush fix given)
2. Oil, coolant or diesel on the belt and pulleys (bush fix given; 1 to check against the manual)
3. Tensioner pulley bearing dry or worn (bush fix given; 3 to check against the manual; 1 unverified figure)
4. Tensioner arm sticking or its spring weak (bush fix given; 3 to check against the manual; 1 unverified figure)
5. Bearing noisy in the alternator, water pump, steering pump or fan pulley (bush fix given; 5 to check against the manual)
6. Belt broken or thrown off (no safe bush option)
7. Pulley out of line, loose bracket or wrong belt (bush fix given; 1 to check against the manual)
8. Noise is from the crankshaft pulley or the timing gear case, not the belt drive (no safe bush option)

### Marked CHECK AGAINST MANUAL

- Cause 2: The fluid is from the power steering
- Cause 3: Tensioner pulley bearing dry or worn
- Cause 3: Follow the Cooling system section: Water pump for removing the tensioner. It is held by a single flange nut: the manual figure (Auxiliary belt tensio...
- Cause 3: No new bearing: regrease the old one
- Cause 4: Tensioner arm sticking or its spring weak
- Cause 4: Follow the Cooling system section: Water pump for removing the tensioner. It is held by a single flange nut: the manual figure (Auxiliary belt tensio...
- Cause 4: No new tensioner: free the pivot
- Cause 5: Bearing noisy in the alternator, water pump, steering pump or fan pulley
- Cause 5: Alternator: follow the Electrical section: Generator. An alternator specialist can fit new bearings. Yours is an uprated unit, so take the old one wi...
- Cause 5: Fan pulley: follow the Cooling system section: Fan pulley.
- Cause 5: Nothing to hold the fan pulley while the fan is undone
- Cause 5: The alternator has seized or is breaking up
- Cause 7: Alternator: follow the Electrical section: Generator. Check for missing spacers or washers on the mounting, and that the pulley nut is tight.

### Figures used, all UNVERIFIED until you type them in

- Auxiliary belt tensioner fixing nut torque. Likely the Cooling system section: 'Water pump' and 'Auxiliary mounting bracket and gasket'

## Fault 15: Oil pressure light flicker at hot idle

- File: `content/faults/oil-pressure.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. The list of causes, the gauge test, and the sump, strainer and relief valve steps follow the workshop manual. The idle adjustment page and the oil filter head page were not read. Emergency oils, sump patches, thick oil and raised idle for a worn engine are field practice, not from the manual. How the Zeus gear case is fed with oil is not known.

### Causes

1. Engine oil level low (bush fix given; 1 to check against the manual; 1 unverified figure)
2. Oil pressure switch failing, or its wire chafed (bush fix given; 2 unverified figures)
3. Oil thinned by diesel, heat or age (bush fix given; 2 unverified figures)
4. Idle speed too low (bush fix given; 2 to check against the manual; 2 unverified figures)
5. Oil filter blocked, wrong type or badly fitted (bush fix given; 2 unverified figures)
6. Pick-up strainer choked or pressure relief valve stuck open (no safe bush option; 6 to check against the manual; 2 unverified figures)
7. Engine worn: bearing clearances or oil pump (bush fix given; 3 to check against the manual; 3 unverified figures)
8. Real loss of oil pressure: oil lost or pump not delivering (no safe bush option; 3 to check against the manual)

### Marked CHECK AGAINST MANUAL

- Cause 1: Not enough of the right oil to top up
- Cause 4: Idle speed too low
- Cause 4: Follow the Fuel system section: Low and high idle speed adjustment. The low idle screw and its locknut are on the injection pump: the manual figure (...
- Cause 6: Pick-up strainer choked or pressure relief valve stuck open
- Cause 6: Follow the Engine section: Sump and oil pick-up strainer. Drain the oil. The manual gives 22 sump bolts. Break the seal carefully without bending the...
- Cause 6: Unbolt the pick-up pipe and strainer. Wash the gauze clean and fit it with a new sealing ring.
- Cause 6: Follow the Engine section: Oil pressure relief valve. The valve is behind a plug in the base of the front cover. Withdraw the spring and plunger, cle...
- Cause 6: Clean the sump and block faces completely. The manual seals the sump with a bead of sealant, not a gasket: the manual figure (Engine oil sump bolt to...
- Cause 6: The opened gasket set lacks the piece you need
- Cause 7: Engine worn: bearing clearances or oil pump
- Cause 7: If the pressure is low: the oil pump is in the front cover, behind the timing gears. Bearings need the sump off at least, and usually the engine out....
- Cause 7: No workshop within reach
- Cause 8: Real loss of oil pressure: oil lost or pump not delivering
- Cause 8: A drain plug is lost or the sump is holed
- Cause 8: An oil cooler pipe has burst

### Figures used, all UNVERIFIED until you type them in

- Engine oil grade and specification. Likely the Lubricants, fluids and capacities section: recommended lubricants
- Engine oil pressure at idle, engine at normal running temperature. Likely the Engine section: 'Engine oil pressure test'
- Oil pressure switch tightening torque. Likely the Engine section, or Engine torque values
- Engine oil capacity with filter. Likely section 09, Lubricants, fluids and capacities
- Engine idle speed, warm. Likely Engine tuning data, and the Fuel system section: 'Low and high idle speed adjustment'
- Oil filter part number. Parts catalogue, engine lubrication section. Not in the workshop manual
- Oil filter: how far to tighten by hand after the seal touches. Likely the Maintenance section: 'Renew engine oil and filter'. Often printed on the filter as well
- Engine oil sump bolt torque. Likely the Engine section: 'Engine oil sump'

## Fault 16: Starter, solenoid and charging faults

- File: `content/faults/starter-charging.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. Starter removal, the charging checks, the voltage-drop tests and the warning about disconnecting with the engine running follow the workshop manual. Tapping and bridging the solenoid, the temporary start lead, bump starting, the test-light drain test and driving without an alternator are field practice, not from the manual. Whether an immobiliser or starter relay is fitted is not known.

### Causes

1. Battery terminals or earth straps loose or corroded (bush fix given)
2. Starter battery flat or failing (bush fix given; 1 to check against the manual; 1 unverified figure)
3. Starter solenoid contacts burnt or sticking (bush fix given; 4 to check against the manual; 1 unverified figure)
4. No start signal reaching the solenoid: switch, wire or immobiliser (bush fix given; 5 to check against the manual)
5. Starter motor worn: brushes, drive gear or bearings (bush fix given; 3 to check against the manual; 1 unverified figure)
6. Alternator not charging (bush fix given; 5 to check against the manual; 3 unverified figures)
7. Charging or warning light wiring fault (bush fix given; 3 to check against the manual; 1 unverified figure)
8. Something draining the battery when parked (bush fix given)
9. Auxiliary belt slipping or off: alternator not being driven (no safe bush option)

### Marked CHECK AGAINST MANUAL

- Cause 2: Bump start or tow start
- Cause 3: Starter solenoid contacts burnt or sticking
- Cause 3: Follow the Electrical section: Starter motor. Disconnect the battery, then the leads from the solenoid. Label them.
- Cause 3: Undo the starter fixings to the flywheel housing. The manual gives three: the manual figure (Starter motor fixing torque). Support the starter: it is...
- Cause 3: Tapping no longer works: bridge the solenoid
- Cause 4: No start signal reaching the solenoid: switch, wire or immobiliser
- Cause 4: Use the wiring diagram in the Electrical section. Check for an immobiliser or a starter relay on your vehicle: export builds vary.
- Cause 4: The signal cannot be found or repaired: fit a temporary start lead
- Cause 4: No spare relay
- Cause 4: An alarm or immobiliser is fitted and has locked the starter
- Cause 5: Starter motor worn: brushes, drive gear or bearings
- Cause 5: Follow the Electrical section: Starter motor. Disconnect the battery and the solenoid leads, then undo the fixings to the flywheel housing: the manua...
- Cause 5: No replacement starter: free a sticking drive
- Cause 6: Alternator not charging
- Cause 6: Follow the Electrical section: Generator testing in position. Check the battery, the belt and every connection first.
- Cause 6: Voltage-drop test: multimeter on a low DC volts range. Put one probe on the battery post and the other on the far end of the same cable. While a help...
- Cause 6: Follow the Electrical section: Generator. Yours is an uprated unit: label each wire and note how it is mounted and spaced before removal.
- Cause 6: The alternator is overcharging
- Cause 7: Charging or warning light wiring fault
- Cause 7: Check the earth path from the alternator body through its bracket to the engine. The manual tests this as a voltage drop: the manual figure (Greatest...
- Cause 7: The warning bulb has blown and there is no spare

### Figures used, all UNVERIFIED until you type them in

- Battery voltage at rest, fully charged. Likely the Electrical section: 'Charging system check'. Also the battery maker data for your Optima battery
- Starter motor fixing torque. Likely the Electrical section: 'Starter motor', or Engine torque values
- Charging voltage at the battery with the engine running. Likely the Electrical section: 'Generator' and 'Charging system check'. Also the maker data for your uprated alternator
- Greatest allowed voltage drop in the charging circuit, positive side and earth side. Likely the Electrical section: 'Testing in position: charging circuit resistance test'

## Fault 17: Clutch hydraulics and clutch fork or pivot failure

- File: `content/faults/clutch.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft from general knowledge. The fault-finding order follows the workshop manual clutch fault diagnosis. Clutchless driving, the push rod test by hand and freeing a stuck plate are field practice, not from the manual.

### Causes

1. Low fluid or air in the clutch hydraulics (bush fix given; 4 unverified figures)
2. Master cylinder leaking at the pedal end (fluid down the pedal) (bush fix given; 5 unverified figures)
3. Master cylinder seals worn inside (no leak to see) (bush fix given; 4 unverified figures)
4. Slave cylinder leaking or seized (bush fix given; 2 unverified figures)
5. Flexible hose, pipe or union leaking or swollen (bush fix given; 1 unverified figure)
6. Pedal or push rod set wrongly, or the pedal pivot stiff (bush fix given; 1 to check against the manual; 3 unverified figures)
7. Release fork worn or punched through at its pivot (bush fix given; 1 to check against the manual; 2 unverified figures)
8. Release bearing worn or noisy (bush fix given)
9. Clutch plate worn out or contaminated with oil (bush fix given; 2 unverified figures)
10. Clutch plate stuck to the flywheel or dragging (bush fix given; 2 to check against the manual)

### Marked CHECK AGAINST MANUAL

- Cause 6: I do not have the figures
- Cause 7: Slave push rod, with the cylinder unbolted: remove the two bolts and ease the cylinder back, pipe still connected. Leave the push rod clipped to the...
- Cause 10: Clutch plate stuck to the flywheel or dragging
- Cause 10: Free a rusted plate with the method in the bush fix. It is field practice and is not in the workshop manual.

### Figures used, all UNVERIFIED until you type them in

- Clutch fluid level in the reservoir. Likely the Maintenance section: 'Check/top up clutch fluid reservoir'
- Clutch fluid specification. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids. Also printed on the reservoir cap
- Clutch pedal height: lower edge of the pedal to the floor, without a mat. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Minimum free play at the clutch pedal before pressure is felt. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Clutch hose and pipe union torque. Likely the Clutch section: the note at the start of 'Master cylinder' and 'Slave cylinder'
- Free play between the master cylinder push rod and piston. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Slave cylinder to bell housing bolt torque. Likely the Clutch section, or the torque values in the Manual gearbox section
- Clutch release fork (release lever) part number. Parts catalogue, clutch section. Not in the workshop manual
- Clutch pressure plate (cover) bolt torque. Likely the Clutch section: 'Clutch assembly'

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

## Job 8: Clutch hydraulic bleed

- File: `content/jobs/clutch-bleed.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft. The bleed method follows the workshop manual: bleed hydraulic system. Bleeding alone, bleeding without a tube and bleeding at a union are field practice, not from the manual.
- Manual section: Likely the Clutch section: 'Bleed hydraulic system'. The pedal figures are under 'Clutch pedal and master cylinder setting' in the same section.

### Steps

1. Park, chock and protect the paint
2. Check the fluid and top up the reservoir (1 to check against the manual; 2 unverified figures)
3. Find out why it needs bleeding
4. Fit the tube and jar to the bleed screw
5. Bleed until no air comes out
6. Close the bleed screw and top up (2 unverified figures)
7. Check for leaks with the pedal pressed and at rest
8. Check the pedal height and free play (1 to check against the manual; 2 unverified figures)
9. Check that the gears select cleanly, engine running, vehicle stationary
10. Clean up, dispose of the old fluid and log the job

### Marked CHECK AGAINST MANUAL

- Step 2: The cap is marked with a different fluid type from the one I carry
- Step 8: I do not have the figures
- Whole entry: What I find does not match these steps

### Figures used, all UNVERIFIED until you type them in

- Clutch fluid specification. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids. Also printed on the reservoir cap
- Clutch fluid level in the reservoir. Likely the Maintenance section: 'Check/top up clutch fluid reservoir'
- Slave cylinder bleed screw torque. Likely the Clutch section, or its torque values. May not be given
- Minimum free play at the clutch pedal before pressure is felt. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Clutch pedal height: lower edge of the pedal to the floor, without a mat. Likely the Clutch section: 'Clutch pedal and master cylinder setting'

## Job 9: Clutch slave cylinder replacement

- File: `content/jobs/clutch-slave.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft. Step order follows the workshop manual: slave cylinder remove and refit, then bleed hydraulic system. The hand test of the release fork through the cylinder opening is field practice, not from the manual. Confirm the pipe joint type and the backing plate on the vehicle.
- Manual section: Likely the Clutch section: 'Slave cylinder' (remove and refit) and 'Bleed hydraulic system'. The pedal figures are under 'Clutch pedal and master cylinder setting'.

### Steps

1. Park, chock and protect the paint
2. Find the slave cylinder and compare the new one with it (1 to check against the manual; 1 unverified figure)
3. Drain the fluid at the bleed screw
4. Disconnect the pipe and plug it (1 to check against the manual)
5. Unbolt the cylinder and withdraw it (1 to check against the manual)
6. Look at what came off, and at the release fork (1 to check against the manual)
7. Fit the new cylinder (1 to check against the manual; 1 unverified figure)
8. Reconnect the pipe (1 unverified figure)
9. Check the fluid and top up the reservoir (1 to check against the manual; 2 unverified figures)
10. Fit the tube and jar to the bleed screw
11. Bleed until no air comes out
12. Close the bleed screw and top up (2 unverified figures)
13. Check for leaks with the pedal pressed and at rest
14. Check the pedal height and free play (1 to check against the manual; 2 unverified figures)
15. Check that the gears select cleanly, engine running, vehicle stationary
16. Clean up, dispose of the old fluid and log the job

### Marked CHECK AGAINST MANUAL

- Step 2: I cannot see a backing plate
- Step 4: A banjo bolt holds the pipe, not a union nut
- Step 5: The push rod came out with the cylinder
- Step 6: Look at what came off, and at the release fork
- Step 7: The bolts only fit with the bleed screw pointing down
- Step 9: The cap is marked with a different fluid type from the one I carry
- Step 14: I do not have the figures
- Whole entry: What I find does not match these steps

### Figures used, all UNVERIFIED until you type them in

- Clutch slave cylinder part number. Parts catalogue, clutch section. Not in the workshop manual
- Slave cylinder to bell housing bolt torque. Likely the Clutch section, or the torque values in the Manual gearbox section
- Clutch hose and pipe union torque. Likely the Clutch section: the note at the start of 'Master cylinder' and 'Slave cylinder'
- Clutch fluid specification. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids. Also printed on the reservoir cap
- Clutch fluid level in the reservoir. Likely the Maintenance section: 'Check/top up clutch fluid reservoir'
- Slave cylinder bleed screw torque. Likely the Clutch section, or its torque values. May not be given
- Minimum free play at the clutch pedal before pressure is felt. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Clutch pedal height: lower edge of the pedal to the floor, without a mat. Likely the Clutch section: 'Clutch pedal and master cylinder setting'

## Job 10: Clutch master cylinder replacement

- File: `content/jobs/clutch-master.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft. Step order follows the workshop manual: master cylinder remove and refit for right-hand drive, bleed hydraulic system, then clutch pedal and master cylinder setting. Confirm on the vehicle how the air cleaner, trim and pedal box are arranged, and the type of push rod fixing.
- Manual section: Likely the Clutch section: 'Master cylinder' (remove and refit), 'Clutch pedal and master cylinder setting' and 'Bleed hydraulic system'.

### Steps

1. Park, chock and protect the paint
2. Find the master cylinder and compare the new one with it (1 to check against the manual; 1 unverified figure)
3. Drain the fluid
4. Disconnect the pipe from the master cylinder and plug both
5. Clear the way: air cleaner and footwell trim (2 to check against the manual)
6. Unbolt the pedal box and lift it out (1 to check against the manual)
7. Take the old cylinder off the pedal box (1 to check against the manual)
8. Check the pedal pivot, bushes and spring (1 to check against the manual)
9. Fit the new cylinder to the pedal box (1 to check against the manual)
10. Refit the pedal box and reconnect the pipe (1 unverified figure)
11. Check the fluid and top up the reservoir (1 to check against the manual; 2 unverified figures)
12. Fit the tube and jar to the bleed screw
13. Bleed until no air comes out
14. Close the bleed screw and top up (2 unverified figures)
15. Set the pedal height and push rod free play (3 to check against the manual; 3 unverified figures)
16. Refit the top cover, air cleaner and trim
17. Check for leaks with the pedal pressed and at rest
18. Check the pedal height and free play (1 to check against the manual; 1 unverified figure)
19. Check that the gears select cleanly, engine running, vehicle stationary
20. Clean up, dispose of the old fluid and log the job

### Marked CHECK AGAINST MANUAL

- Step 2: The layout does not match the description
- Step 5: Clear the way: air cleaner and footwell trim
- Step 5: There is no trim panel, or it is fixed differently
- Step 6: Unbolt the pedal box and lift it out
- Step 7: The push rod is fixed differently from this
- Step 8: The return spring is broken or missing
- Step 9: The new push rod is a different length or thread
- Step 11: The cap is marked with a different fluid type from the one I carry
- Step 15: Set the pedal height and push rod free play
- Step 15: I do not have the figures
- Step 15: I cannot find a pedal stop
- Step 18: I do not have the figures
- Whole entry: What I find does not match these steps

### Figures used, all UNVERIFIED until you type them in

- Clutch master cylinder part number. Parts catalogue, clutch section. Not in the workshop manual
- Clutch hose and pipe union torque. Likely the Clutch section: the note at the start of 'Master cylinder' and 'Slave cylinder'
- Clutch fluid specification. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids. Also printed on the reservoir cap
- Clutch fluid level in the reservoir. Likely the Maintenance section: 'Check/top up clutch fluid reservoir'
- Slave cylinder bleed screw torque. Likely the Clutch section, or its torque values. May not be given
- Clutch pedal height: lower edge of the pedal to the floor, without a mat. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Free play between the master cylinder push rod and piston. Likely the Clutch section: 'Clutch pedal and master cylinder setting'
- Minimum free play at the clutch pedal before pressure is felt. Likely the Clutch section: 'Clutch pedal and master cylinder setting'

## Job 11: Timing belt and auxiliary belt inspection and replacement

- File: `content/jobs/belts.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft. Belt removal and refit follow the workshop manual auxiliary drive belt procedure, including the tensioner wear lines. The manual fan cowl page was not read. The direction the tensioner turns, the belt inspection limits, the pulley checks, cleaning the pulleys and the belt route advice are field practice, not from the manual. There is no drawing of the true belt route. The timing gear check is general: no Zeus instructions were available.
- Manual section: The auxiliary drive belt procedure is in the Electrical section, under 'Auxiliary drive belt'. The fan cowl is in the Cooling system section. Timing belt renewal, for an engine that still has one, is in the Engine section and needs special tools.

### Steps

1. Park, chock and disconnect the battery
2. Know which belts this engine has (1 to check against the manual; 1 unverified figure)
3. Inspect the belt in place
4. Read the tensioner wear lines (2 to check against the manual; 1 unverified figure)
5. Photograph and sketch the belt route (2 to check against the manual)
6. Make room at the fan (3 to check against the manual)
7. Release the tensioner and slip the belt off (2 to check against the manual)
8. Compare the old belt with the new one (1 unverified figure)
9. Spin and rock every pulley with the belt off
10. Check the tensioner arm and clean the pulleys
11. Fit the belt
12. Check the seating, and refit the cowl (1 to check against the manual)
13. Reconnect the battery, run and watch
14. Look over the timing gear case (1 to check against the manual)
15. Record the job and stow the old belt

### Marked CHECK AGAINST MANUAL

- Step 2: I am not sure the gears are fitted
- Step 4: Read the tensioner wear lines
- Step 4: I cannot find any lines
- Step 5: Photograph and sketch the belt route
- Step 5: The belt has already come off and I have no record of the route
- Step 6: Make room at the fan
- Step 6: The cowl will not lift clear
- Step 6: There is already room to pass the belt
- Step 7: Release the tensioner and slip the belt off
- Step 7: The arm does not move either way
- Step 12: The tensioner lines are in line with a new belt
- Step 14: Look over the timing gear case
- Whole entry: The tensioner arm will not move
- Whole entry: What I find does not match these steps
- Whole entry: There are two belts, or a belt with an adjuster

### Figures used, all UNVERIFIED until you type them in

- Timing belt change interval (standard engine only). Likely the Maintenance section: service schedule
- Auxiliary drive belt part number or length. Parts catalogue. Not in the workshop manual

## Job 12: Coolant change, hose check and glow plug test

- File: `content/jobs/coolant-glow.json`
- Status: general knowledge - needs my review
- Note: Stage 6 draft. The drain and refill order follows the workshop manual: drain and refill cooling system. Glow plug removal follows the manual heater plugs procedure. The water flush, the test light check of each plug, taped hoses and reused coolant are field practice, not from the manual.
- Manual section: Likely the Cooling system section: 'Drain and refill cooling system'. Coolant type and mixture are under 'Recommended lubricants and fluids'. Glow plugs are in the Fuel system section: 'Heater plugs'.

### Steps

1. Park, let the engine go cold, and chock
2. Check what you have and decide how far to go (1 to check against the manual; 3 unverified figures)
3. Check every hose and clip
4. Check the radiator and intercooler fins
5. Open the expansion tank and look at the coolant (1 unverified figure)
6. Drain the coolant at the bottom hose
7. Open the thermostat housing plug and the radiator plug
8. Flush with clean water if the old coolant was dirty (1 to check against the manual)
9. Refit the bottom hose
10. Mix the new coolant (2 unverified figures)
11. Fill through the expansion tank until the radiator is full (1 to check against the manual)
12. Add the settling amount, then fit the last plug and the cap (1 unverified figure)
13. Run the engine, let it cool, and check the level (1 to check against the manual; 2 unverified figures)
14. Glow plugs: check that power reaches them
15. Glow plugs: test each plug on its own (1 to check against the manual; 1 unverified figure)
16. Glow plugs: renew a dead plug (2 to check against the manual; 3 unverified figures)
17. Clean up, dispose of the old coolant, and log the job

### Marked CHECK AGAINST MANUAL

- Step 2: I am not sure what type of coolant is in it now
- Step 8: Flush with clean water if the old coolant was dirty
- Step 11: Fill through the expansion tank until the radiator is full
- Step 13: Run the engine, let it cool, and check the level
- Step 15: Glow plugs: test each plug on its own
- Step 16: No torque wrench to hand
- Step 16: The new plug looks different from the old one
- Whole entry: No torque wrench to hand
- Whole entry: No copper grease
- Whole entry: What I find does not match these steps

### Figures used, all UNVERIFIED until you type them in

- Cooling system capacity. Likely the Lubricants, fluids and capacities section
- Anti-freeze (coolant) type. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids
- Coolant change interval. Likely the Maintenance section: maintenance schedule
- Coolant level in the expansion tank, cold. Likely the Cooling system section: 'Drain and refill cooling system', and the Maintenance section
- Coolant mixture: proportion of anti-freeze to water. Likely the Cooling system section: 'Drain and refill cooling system', and Lubricants, fluids and capacities
- Extra coolant added to the expansion tank after the radiator is full. Likely the Cooling system section: 'Drain and refill cooling system'
- How long to idle the engine after refilling the coolant. Likely the Cooling system section: 'Drain and refill cooling system'
- Glow plug resistance when good. Likely section 19, Fuel system (glow plugs), or section 86, Electrical
- Glow plug (heater plug) tightening torque. Likely the Fuel system section: 'Heater plugs'
- Rocker cover breather valve bolt torque. Likely the Fuel system section: 'Heater plugs' (the breather valve comes off to reach no. 3)
- Glow plug part number. Parts catalogue, fuel system or electrical section. Not in the workshop manual

