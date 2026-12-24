// Colours in the town are plain hex values, as in the design sample, so three's colour conversion must be off
// before any Color is made. Every module that makes colours at load time imports this first.
import { ColorManagement } from 'three';

ColorManagement.enabled = false;
