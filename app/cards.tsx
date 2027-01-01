'use client';
import type {ComponentType} from 'react';
import {ChargeSection,ContractSection} from './ContractsView';
import {DealSection} from './DealsView';
import type {KindId,Row} from './kinds';
import {EstateSection,FilingSection} from './EstatesView';
import {VehicleSection} from './FleetView';
import {ItemSection,OrderSection} from './StockView';
import {AskSection} from './PortalView';
import {LeaveSection} from './TeamView';
import {ReviewSection} from './SiteView';
import {OnlinePart} from './CheckoutView';
import {IntakeSection} from './IntakeView';
import {TicketSection} from './TicketView';
import {MissionPart} from './MissionView';
import {RelayPart} from './NetworkView';
import {DisputeSection} from './DisputeView';
import {DocSection} from './PapersView';
import {PrecheckSection,TemplateSection} from './TemplatesView';
import {TheftSection,ToolSection} from './ToolsView';

// Ce que la fiche d'un module montre de plus que ses cases. Un genre absent n'a que ses cases.
export const cards:{[K in KindId]?:ComponentType<{row:Row<K>}>}={template:TemplateSection,precheck:PrecheckSection,estate:EstateSection,filing:FilingSection,deal:DealSection,item:ItemSection,order:OrderSection,tool:ToolSection,theft:TheftSection,vehicle:VehicleSection,contract:ContractSection,charge:ChargeSection,leave:LeaveSection,review:ReviewSection,relay:RelayPart,errand:MissionPart,intake:IntakeSection,ticket:TicketSection,online:OnlinePart,ask:AskSection,doc:DocSection,dispute:DisputeSection};
