import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    computeBars,
    computeDonut,
    computePoints,
    svgPointFromEvent,
    svgToWidgetPoint,
    widgetPointFromEvent,
} from './geometry.ts';
import {PAD} from './constants.ts';
import type {ChartPoint} from '../types.ts';

/* ------------------------------------------------------------------ */
/*  computeBars                                                        */
/* ------------------------------------------------------------------ */

test('computeBars computes correct positions for two bars', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 50},
        {label: 'B', value: 100},
    ];
    const plotW = 280;
    const plotH = 200;
    const barW = 20;
    const max = 100;

    const result = computeBars(data, plotW, plotH, barW, max);
    assert.strictEqual(result.length, 2);

    // bw = plotW / max(data.length, 1) = 280 / 2 = 140
    // bar 0: x = PAD.left + 0*140 + (140-20)/2 = 44 + 60 = 104
    //         h = (50/100)*200 = 100, y = PAD.top + 200 - 100 = 24 + 100 = 124
    assert.strictEqual(result[0].x, 104);
    assert.strictEqual(result[0].h, 100);
    assert.strictEqual(result[0].y, 124);
    assert.strictEqual(result[0].bw, 140);

    // bar 1: x = PAD.left + 1*140 + (140-20)/2 = 44 + 140 + 60 = 244
    //         h = (100/100)*200 = 200, y = PAD.top + 200 - 200 = 24
    assert.strictEqual(result[1].x, 244);
    assert.strictEqual(result[1].h, 200);
    assert.strictEqual(result[1].y, 24);
});

test('computeBars handles single data point', () => {
    const data: ChartPoint[] = [{label: 'Solo', value: 75}];
    const result = computeBars(data, 280, 200, 30, 100);
    // bw = 280 / max(1,1) = 280
    // x = 44 + 0 + (280-30)/2 = 44 + 125 = 169
    assert.strictEqual(result[0].x, 169);
    assert.strictEqual(result[0].h, 150); // 75/100*200
});

test('computeBars handles zero value → zero height', () => {
    const data: ChartPoint[] = [{label: 'Zero', value: 0}];
    const result = computeBars(data, 200, 100, 10, 50);
    assert.strictEqual(result[0].h, 0);
    assert.strictEqual(result[0].y, PAD.top + 100); // sits at baseline
});

test('computeBars preserves label and value from input', () => {
    const data: ChartPoint[] = [{label: 'Foo', value: 42}];
    const result = computeBars(data, 200, 100, 10, 100);
    assert.strictEqual(result[0].label, 'Foo');
    assert.strictEqual(result[0].value, 42);
});

/* ------------------------------------------------------------------ */
/*  computePoints                                                      */
/* ------------------------------------------------------------------ */

test('computePoints computes correct x/y for line chart', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 0},
        {label: 'B', value: 100},
    ];
    const plotW = 200;
    const plotH = 200;
    const max = 100;

    const result = computePoints(data, plotW, plotH, max);
    assert.strictEqual(result.length, 2);

    // bw = plotW / max(2-1, 1) = 200
    // point 0: x = 44 + 0 = 44, y = 24 + 200 - (0/100)*200 = 224
    assert.strictEqual(result[0].x, 44);
    assert.strictEqual(result[0].y, 224);

    // point 1: x = 44 + 200 = 244, y = 24 + 200 - (100/100)*200 = 24
    assert.strictEqual(result[1].x, 244);
    assert.strictEqual(result[1].y, 24);
});

test('computePoints handles single point', () => {
    const data: ChartPoint[] = [{label: 'Only', value: 50}];
    const result = computePoints(data, 200, 200, 100);
    // bw = 200 / max(0, 1) = 200
    // x = 44, y = 24 + 200 - (50/100)*200 = 124
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].x, 44);
    assert.strictEqual(result[0].y, 124);
});

test('computePoints handles all-zero values', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 0},
        {label: 'B', value: 0},
    ];
    const result = computePoints(data, 200, 200, 100);
    // Both y = PAD.top + 200 = 224
    assert.ok(result.every((p) => p.y === 224));
});

/* ------------------------------------------------------------------ */
/*  computeDonut                                                       */
/* ------------------------------------------------------------------ */

test('computeDonut computes correct segments for two slices', () => {
    const data: ChartPoint[] = [
        {label: 'Yes', value: 75},
        {label: 'No', value: 25},
    ];
    const colors = ['#ff0000', '#0000ff'];
    const result = computeDonut(data, colors);

    assert.strictEqual(result.total, 100);
    assert.strictEqual(result.r, 80);
    assert.ok(Math.abs(result.circ - 2 * Math.PI * 80) < 1e-10);

    assert.strictEqual(result.segments.length, 2);

    // Segment 0: frac = 75/100 = 0.75
    assert.strictEqual(result.segments[0].frac, 0.75);
    assert.strictEqual(result.segments[0].pct, 75);
    assert.strictEqual(result.segments[0].label, 'Yes');
    assert.strictEqual(result.segments[0].value, 75);
    assert.strictEqual(result.segments[0].color, '#ff0000');
    assert.strictEqual(Object.is(result.segments[0].offset, -0) ? 0 : result.segments[0].offset, 0); // acc starts at 0 → -0 in JS

    // Segment 1: frac = 25/100 = 0.25
    assert.strictEqual(result.segments[1].frac, 0.25);
    assert.strictEqual(result.segments[1].pct, 25);
    assert.strictEqual(result.segments[1].label, 'No');
    assert.strictEqual(result.segments[1].color, '#0000ff');
    // offset = -0.75 * circ
    assert.ok(Math.abs(result.segments[1].offset - -0.75 * result.circ) < 1e-10);
});

test('computeDonut handles single slice (100%)', () => {
    const data: ChartPoint[] = [{label: 'Only', value: 50}];
    const result = computeDonut(data, ['#aaa']);

    assert.strictEqual(result.segments.length, 1);
    assert.strictEqual(result.segments[0].frac, 1);
    assert.strictEqual(result.segments[0].pct, 100);
    assert.strictEqual(Object.is(result.segments[0].offset, -0) ? 0 : result.segments[0].offset, 0);
});

test('computeDonut handles all-zero values without division by zero', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 0},
        {label: 'B', value: 0},
    ];
    const result = computeDonut(data, ['#111', '#222']);

    assert.strictEqual(result.total, 0);
    assert.ok(result.segments.every((s) => s.frac === 0));
    assert.ok(result.segments.every((s) => s.pct === 0));
    assert.ok(result.segments.every((s) => s.dash === 0));
});

test('computeDonut wraps colors when fewer colors than segments', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 1},
        {label: 'B', value: 1},
        {label: 'C', value: 1},
    ];
    const result = computeDonut(data, ['#red']);

    assert.strictEqual(result.segments[0].color, '#red');
    assert.strictEqual(result.segments[1].color, '#red'); // wrapped
    assert.strictEqual(result.segments[2].color, '#red'); // wrapped
});

test('computeDonut pct rounds correctly', () => {
    const data: ChartPoint[] = [
        {label: 'A', value: 1},
        {label: 'B', value: 2},
        {label: 'C', value: 3},
    ];
    const result = computeDonut(data, ['#a', '#b', '#c']);
    // 1/6 ≈ 16.67 → 17, 2/6 ≈ 33.33 → 33, 3/6 = 50
    assert.strictEqual(result.segments[0].pct, 17);
    assert.strictEqual(result.segments[1].pct, 33);
    assert.strictEqual(result.segments[2].pct, 50);
});

/* ------------------------------------------------------------------ */
/*  svgPointFromEvent                                                  */

/* ------------------------------------------------------------------ */

function makeDOMRect(left: number, top: number, width: number, height: number): DOMRect {
    return {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
        toJSON: () => ''
    } as DOMRect;
}

function makePointerEvent(clientX: number, clientY: number): PointerEvent {
    return {clientX, clientY} as unknown as PointerEvent;
}

test('svgPointFromEvent converts coordinates correctly', () => {
    const rect = makeDOMRect(100, 50, 400, 300);
    const e = makePointerEvent(300, 200); // middle of the rect
    const result = svgPointFromEvent(e, rect, 340, 260);
    // x = ((300-100)/400)*340 = (200/400)*340 = 170
    // y = ((200-50)/300)*260 = (150/300)*260 = 130
    assert.deepStrictEqual(result, {x: 170, y: 130});
});

test('svgPointFromEvent returns null for undefined rect', () => {
    const e = makePointerEvent(100, 100);
    assert.strictEqual(svgPointFromEvent(e, undefined, 340, 260), null);
});

test('svgPointFromEvent returns null for zero-size rect', () => {
    const rect = makeDOMRect(0, 0, 0, 0);
    const e = makePointerEvent(100, 100);
    assert.strictEqual(svgPointFromEvent(e, rect, 340, 260), null);
});

/* ------------------------------------------------------------------ */
/*  widgetPointFromEvent                                               */
/* ------------------------------------------------------------------ */

test('widgetPointFromEvent subtracts widget origin', () => {
    const rect = makeDOMRect(200, 100, 300, 250);
    const e = makePointerEvent(250, 150);
    const result = widgetPointFromEvent(e, rect);
    assert.deepStrictEqual(result, {x: 50, y: 50});
});

test('widgetPointFromEvent uses zero when widgetRect is undefined', () => {
    const e = makePointerEvent(123, 456);
    const result = widgetPointFromEvent(e, undefined);
    assert.deepStrictEqual(result, {x: 123, y: 456});
});

/* ------------------------------------------------------------------ */
/*  svgToWidgetPoint                                                   */
/* ------------------------------------------------------------------ */

test('svgToWidgetPoint converts SVG coords to widget-relative coords', () => {
    const svgRect = makeDOMRect(100, 50, 400, 300);
    const widgetRect = makeDOMRect(50, 20, 500, 400);
    const W = 340;
    const H = 260;

    const result = svgToWidgetPoint(170, 130, svgRect, widgetRect, W, H);
    // x = 100 - 50 + (170/340)*400 = 50 + 200 = 250
    // y = 50 - 20 + (130/260)*300 = 30 + 150 = 180
    assert.deepStrictEqual(result, {x: 250, y: 180});
});

test('svgToWidgetPoint returns (0,0) when svgRect is undefined', () => {
    const widgetRect = makeDOMRect(50, 20, 500, 400);
    const result = svgToWidgetPoint(100, 100, undefined, widgetRect, 340, 260);
    assert.deepStrictEqual(result, {x: 0, y: 0});
});

test('svgToWidgetPoint returns (0,0) when widgetRect is undefined', () => {
    const svgRect = makeDOMRect(100, 50, 400, 300);
    const result = svgToWidgetPoint(100, 100, svgRect, undefined, 340, 260);
    assert.deepStrictEqual(result, {x: 0, y: 0});
});

test('svgToWidgetPoint returns (0,0) when both rects are undefined', () => {
    const result = svgToWidgetPoint(100, 100, undefined, undefined, 340, 260);
    assert.deepStrictEqual(result, {x: 0, y: 0});
});
