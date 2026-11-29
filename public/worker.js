import {quantize} from './core.js';
import {smoothColors,cleanGrid} from './pattern-effects.js';
import {structureMask,liftNeutralShadows} from './structure-detail.js';
self.onmessage=e=>{try{let {data,w,h,palette,maxColors,stock,strategy,includeSpecial,cleanup='mild',preserveStructure=false,shadowLift=0}=e.data;data=liftNeutralShadows(data,shadowLift);const structure=preserveStructure?structureMask(data,w,h):null;data=smoothColors(data,w,h,cleanup,structure);const raw=quantize(data,w,h,palette,maxColors,stock,strategy,includeSpecial,structure);self.postMessage({grid:cleanGrid(raw,w,h,palette,cleanup,stock,strategy,structure)})}catch(error){self.postMessage({error:error.message})}};
