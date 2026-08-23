import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseData} from './parseData.ts';
import type {WidgetAttrs} from '../types.ts';

// Helper: minimal WidgetAttrs
const attrs = (data?: string): Record<string, string> =>
    data !== undefined ? {data} : {};

test('parseData returns parsed JSON array from attrs.data', () => {
    const json = JSON.stringify([
        {label: 'A', value: 10},
        {label: 'B', value: 20},
    ]);
    const result = parseData(attrs(json), '');
    assert.deepStrictEqual(result, [
        {label: 'A', value: 10},
        {label: 'B', value: 20},
    ]);
});

test('parseData returns single-item JSON array', () => {
    const json = JSON.stringify([{label: 'X', value: 42}]);
    const result = parseData(attrs(json), '');
    assert.deepStrictEqual(result, [{label: 'X', value: 42}]);
});

test('parseData ignores non-array JSON in attrs.data and falls through to CSV', () => {
    const json = JSON.stringify({not: 'an array'});
    const result = parseData(attrs(json), 'foo,5\nbar,10');
    assert.deepStrictEqual(result, [
        {label: 'foo', value: 5},
        {label: 'bar', value: 10},
    ]);
});

test('parseData ignores invalid JSON in attrs.data and falls through to CSV', () => {
    const result = parseData(attrs('not json at all'), 'a,1');
    assert.deepStrictEqual(result, [{label: 'a', value: 1}]);
});

test('parseData parses CSV string when no attrs.data', () => {
    const result = parseData(attrs(), 'Alpha,100\nBeta,200\nGamma,300');
    assert.deepStrictEqual(result, [
        {label: 'Alpha', value: 100},
        {label: 'Beta', value: 200},
        {label: 'Gamma', value: 300},
    ]);
});

test('parseData parses CSV with headers by treating first row as data', () => {
    // CSV "headers" are just treated as a normal row — no special header logic.
    // parseFloat("Amount") → NaN → falsy → defaults to 0 via || 0
    const result = parseData(attrs(), 'Category,Amount\nElectronics,50\nBooks,30');
    assert.deepStrictEqual(result, [
        {label: 'Category', value: 0},
        {label: 'Electronics', value: 50},
        {label: 'Books', value: 30},
    ]);
});

test('parseData returns empty array for empty string', () => {
    const result = parseData(attrs(), '');
    assert.deepStrictEqual(result, []);
});

test('parseData returns empty array for whitespace-only string', () => {
    const result = parseData(attrs(), '   \n  \n  ');
    assert.deepStrictEqual(result, []);
});

test('parseData handles single CSV row', () => {
    const result = parseData(attrs(), 'Only,7');
    assert.deepStrictEqual(result, [{label: 'Only', value: 7}]);
});

test('parseData handles CSV with extra whitespace', () => {
    const result = parseData(attrs(), '  A , 10 \n B , 20 ');
    assert.deepStrictEqual(result, [
        {label: 'A', value: 10},
        {label: 'B', value: 20},
    ]);
});

test('parseData defaults value to 0 for non-numeric CSV value', () => {
    const result = parseData(attrs(), 'hello,not_a_number');
    assert.deepStrictEqual(result, [{label: 'hello', value: 0}]);
});

test('parseData handles negative values', () => {
    const result = parseData(attrs(), 'Loss,-50');
    assert.deepStrictEqual(result, [{label: 'Loss', value: -50}]);
});

test('parseData handles zero value', () => {
    const result = parseData(attrs(), 'Zero,0');
    assert.deepStrictEqual(result, [{label: 'Zero', value: 0}]);
});

test('parseData handles many columns by only using first two', () => {
    const result = parseData(attrs(), 'A,1,extra,more');
    assert.deepStrictEqual(result, [{label: 'A', value: 1}]);
});

test('parseData handles no attrs key at all', () => {
    const result = parseData({} as WidgetAttrs, 'X,99');
    assert.deepStrictEqual(result, [{label: 'X', value: 99}]);
});

test('parseData with attrs.data as empty string falls through to CSV', () => {
    const result = parseData(attrs(''), 'P,5');
    // attrs.data is '', JSON.parse('') throws, falls through
    assert.deepStrictEqual(result, [{label: 'P', value: 5}]);
});
