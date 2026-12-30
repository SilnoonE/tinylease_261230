# TinyLease · Room Planner & Furniture Layout

[Get TinyLease on Microsoft Store](https://apps.microsoft.com/detail/9NNQZNC661PR) · [변경 보고서 PDF](TinyLease-0.27.0-Report.pdf)

**Windows x64 · Y Labs · 2026-12-30 · v0.27.0**

Will a new desk fit if you still need room to pull out the drawers? TinyLease compares furniture positions in a single rectangular room and shows where an inward-opening door or a drawer would get in the way.

## Can I get to the sofa?

![A side-by-side preview of a 15.5 cm table move](Room-access.png)

In the sample room, a table blocks the front of the sofa. Moving the table 15.5 cm improves access from six to seven items at a 50 cm path width. Review the suggestion, apply it, or undo with **Ctrl+Z**. Locked items stay in place.

## Check before buying

![Desk footprint, drawer clearance and a path from the entrance](Fit-example.png)

1. Enter furniture dimensions in centimetres or inches. Inch inputs round up to whole centimetres.
2. Compare the active plan and up to three saved layouts. Cycle through suggestions independently.
3. Check the footprint in green, the clearance in yellow and the route in blue. Save a 1600 × 1080 PNG or export your editable layout as JSON.

## 0.27.0 변경 내역

- 복구본이나 보관함 내용이 미리보기 이후 바뀌면 불러오기를 중단한다.
- 손상된 자동 저장 원본을 보호하고 별도 보관 후 저장을 재개할 수 있다.
- 단위 전환 시 잘못된 입력을 차단하고 회전한 가구의 도면 치수를 바로잡았다.
- 다른 가구로 가는 길을 유지하면서 통로를 가로막는 가구 하나를 옮기는 방법을 제안한다.

**Verification** · 156 automated tests passed. The Windows WebView2 checks covered English, Korean, Japanese and Simplified Chinese. Microsoft Store submission 5 was submitted for certification on December 30, 2026. The Store may still offer the previous build until certification and publication finish.

**Limits** · A path models a moving square with drawers closed and the door fully open. The search considers a limited set of positions. Check actual dimensions, height clearance and access before buying or moving furniture.

## Explore the source

This repository shares nine application modules from v0.27.0, covering **57.7%** of the first-party runtime source by file size. The calculation excludes tests, generated bundles, build scripts and third-party code. The Windows host, persistence and recovery implementation, and some UI modules remain private. This selection is intended for study. For the Windows application, use the Store link above.

| Start here | What to look for |
| --- | --- |
| [Geometry](src/geometry.js) | Furniture footprints, door swing, free rectangles, obstacle checks and reachable paths |
| [Models](src/models.js) · [Room](src/shell.js) | Constructing furniture and the room from measurements |
| [Rendering](src/render.js) · [Input](src/input.js) | Displaying a floor plan, camera movement and pointer input |
| [Interface](src/ui.js) · [Localization](src/locale.js) | Editing measurements and switching languages |

Run the [38 geometry tests](src/geometry.test.cjs) from the repository root with Node.js 24. No additional packages are needed.

~~~sh
node --test src/geometry.test.cjs
~~~

### 코드 읽는 순서

1. `geometry.js`에서 직사각형 두 개의 간격과 문이 열리는 범위를 계산하는 방법을 확인한다.
2. `geometry.test.cjs`에서 통로 폭이 49cm와 50cm일 때의 결과를 비교한다.
3. `models.js`와 `render.js`에서 실제 치수가 가구와 도면에 반영되는 과정을 따라간다.

© Y Labs


