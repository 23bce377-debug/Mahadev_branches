export interface TelemetryReading {
  vehicleId: string;
  timestamp: string;
  speed: number;
  tankLevel: number;
  engineState: 'ON' | 'OFF';
  gps: { lat: number; lng: number };
}

export interface ITelemetryIngestionAdapter {
  fetchStream(assetId?: string): Promise<TelemetryReading[]>;
}

export class DummyDataGenerator implements ITelemetryIngestionAdapter {
  async fetchStream(assetId?: string): Promise<TelemetryReading[]> {
    const assets = assetId ? [assetId] : ["TATA-2518-A01", "JCB-3DX-E04", "TATA-SIGNA-T08"];
    
    // Simulate some realistic readings with a high chance of a fuel siphoning event.
    const now = Date.now();
    const readings: TelemetryReading[] = [];
    
    for (const v of assets) {
      // 50% chance to simulate an anomaly per fetch to make it easy to trigger in demo
      const isAnomaly = Math.random() < 0.5; 
      
      const tankStart = 200 + Math.random() * 100; // 200-300L
      
      for (let i = 0; i < 5; i++) { // 5 readings spaced by 5 mins
        const t = new Date(now - (4 - i) * 300000);
        let speed = isAnomaly ? 0 : 20 + Math.random() * 40;
        let tankLevel = tankStart - (i * 2); // normal burn 2L per 5 mins
        
        if (isAnomaly && i >= 2) {
           tankLevel -= 50; // sudden drop of 50L while speed is 0
           speed = 0;
        }
        
        readings.push({
          vehicleId: v,
          timestamp: t.toISOString(),
          speed: speed,
          tankLevel: tankLevel,
          engineState: isAnomaly && i >= 2 ? 'OFF' : 'ON',
          gps: { lat: 26.9124 + (Math.random()*0.01), lng: 75.7873 + (Math.random()*0.01) } // Jaipur roughly
        });
      }
    }
    
    return readings;
  }
}

export class TataApiAdapter implements ITelemetryIngestionAdapter {
  async fetchStream(assetId?: string): Promise<TelemetryReading[]> {
    // Stub for live API
    throw new Error("Tata Fleet Edge Pull API not yet implemented with live credentials.");
  }
}

export function createTelemetryAdapter(mode: 'A' | 'B' = 'A'): ITelemetryIngestionAdapter {
  return mode === 'A' ? new DummyDataGenerator() : new TataApiAdapter();
}
