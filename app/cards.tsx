'use client';
import type {ComponentType} from 'react';
import {DealSection} from './DealsView';
import type {KindId,Row} from './kinds';
import {ItemSection,OrderSection} from './StockView';

// Ce que la fiche d'un module montre de plus que ses cases. Un genre absent n'a que ses cases.
export const cards:{[K in KindId]?:ComponentType<{row:Row<K>}>}={deal:DealSection,item:ItemSection,order:OrderSection};
