# UP TO TOP | race kit

Use a 270 × 480 logical viewport. The 1080 × 1920 environment PNGs have 4 physical pixels per logical pixel on each axis. Display them at one quarter size; all other graphics use logical pixels. Use integer scale, nearest sampling, no mipmaps and lossless alpha. Prefer packing only the strips OR the loose frames in a build.

## Motion
manifest.json keys are case-sensitive relative asset paths without .png. Strips run left to right, one row, no padding. frame = cell width and height, fps = suggested playback rate. pivot is normalized from the top left. Character foot anchor is (32,52), equivalent to (0.5,0.1875) from bottom left. Keep transparent margins. In Unity use multiple sprites and grid-by-cell slicing; in Godot use a horizontal frame grid or load frames into animations. Use untrimmed rects. Trigger Blink occasionally over Idle. Hold last frame of Defeat. Leave vertical travel to physics; takeoff and landing include small pose offsets. Use a stable collision shape independent of pixels.

## Worlds
parallax.json lists layers back to front with suggested camera ratios. For rising camera distance d in logical px draw copies at y = round(d × ratio) modulo 480 and y minus 480. Place Decor or the corresponding Loops, not both. Stagger phases. Mask waterfall ends behind ledges. Place Grass and Flower with local y 55 at the ground, Tree at 70. Use sparse foreground accents on outer edges. The PNG planes do not animate by themselves.

## Platforms
Snap platform top at local y 7. Join Left, any number of Repeat tiles, then Right with 32 px steps. Moving animates tread; drive its transform separately. Trigger break and crumble once, then hide; disable disappearing collider near minimum alpha. Spring loop starts extended, compresses at frame 8 and releases by 16. Use Finish as a marker. Collision shapes, spawning, camera and game logic are not included.

## Interface
UI/Layouts are ordered JSON drawing recipes, not engine scenes. Image rectangles start at top left; text positions are centers. bind marks example data to replace. Draw Atlas cells per metrics.json; the 1px outline overlaps adjacent cell edges. Use uppercase. Add touch areas independently. Remap outer margins to device safe areas. Use center stretch for panels and buttons, preserving 12px corners. Gold, green, blue, red and disabled styles have normal and pressed variants. Menu controls are visuals only.
