import { describe,it,expect } from 'vitest';
import { csvCell,csvDocument } from './reports';
describe('spreadsheet-safe CSV exports',()=>{
 it('quotes delimiters and line breaks and neutralizes formula-leading user text',()=>{expect(csvCell('=HYPERLINK("bad")')).toBe('"\'=HYPERLINK(""bad"")"');expect(csvCell('  +SUM(A1)')).toBe('"\'  +SUM(A1)"');expect(csvCell('Home,"West"\nRoom')).toBe('"Home,""West""\nRoom"');});
 it('preserves numeric values including negative savings and Unicode text',()=>{expect(csvCell(-12.5)).toBe('"-12.5"');expect(csvDocument([['₹ savings',-12.5]])).toBe('\uFEFF"₹ savings","-12.5"');});
});
