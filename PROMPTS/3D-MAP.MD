Create a React Native Expo application using Mapbox that replicates the Google Maps navigation interface.

Requirements:

* Use Expo SDK.
* Use @rnmapbox/maps.
* Create a full-screen navigation map.
* Use Mapbox Navigation Night style.
* Camera pitch must be 85 degrees.
* Camera zoom level should stay between 17 and 19.
* Camera bearing should automatically rotate according to vehicle heading.
* Camera should follow the driver's location in real time.
* Display a thick cyan navigation route polyline.
* Add 3D buildings using FillExtrusionLayer.
* Add terrain elevation using Mapbox DEM source.
* Show the vehicle marker near the bottom-center of the screen.
* Keep the route extending toward the horizon like Google Maps Navigation.

UI Components:

Top Banner:

* Turn arrow icon
* Current navigation instruction
* Street name
* Distance to next turn

Right Floating Buttons:

* Compass
* Search
* Voice Guidance

Bottom Left:

* Re-center button

Bottom Navigation Card:

* Estimated travel time
* Remaining distance
* Estimated arrival time
* Exit navigation button

Map Settings:

pitch: 85
zoomLevel: 18
followUserLocation: true
followHeading: true
followZoomLevel: 18

The result should visually resemble Google Maps, Waze, Grab, or Angkas navigation mode, with a realistic 3D perspective and camera positioned behind the moving vehicle.
