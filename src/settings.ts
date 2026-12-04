export class PetsSettings {
  public displaySettings: DisplaySettings = new DisplaySettings();
  public dynamicSizeSettings: DynamicSizeSettings = new DynamicSizeSettings();
  public ballSettings: BallSettings = new BallSettings();
  public behaviorSettings: BehaviorSettings = new BehaviorSettings();
  public sceneSettings: SceneSettings = new SceneSettings();
  public messageSettings: MessageSettings = new MessageSettings();
  public petAssignment: PetAssignment = new PetAssignment();
  public dataPointStore: DataPointStore = new DataPointStore()
}

export class DynamicSizeSettings {
  // This setting overwrites the size measure
  public enableRandomSize: boolean = false;
  public minSizePercent: number = 50;
  public maxSizePercent: number = 150;
}

class DisplaySettings {
  public backgroundColor: string = '#ffffff';
  public enableYAxis: boolean = false;
  public enableTooltips: boolean = true;
  public showNames: boolean = false;
  public petSizePixels: number = 75;
}

class BallSettings {
  public enableBall: boolean = true;
  public ballSize: number = 25;
  public ballColor: string = "#ff0079";
}

class BehaviorSettings {
  // Speed multiplier for everything: 0.5 = calm, 2 = zoomies
  public energy: number = 1;
  public enableMood: boolean = true;
  public enablePacks: boolean = true;
  public enableGreetings: boolean = true;
  public laserMode: boolean = false;
  public enableSound: boolean = false;
  public reduceMotion: boolean = false;
  // Opt-in: share anonymous play counts and show the worldwide badge.
  public enableCommunity: boolean = false;
}

export type Theme = 'plain' | 'grass' | 'office' | 'beach' | 'space' | 'aquarium' | 'winter' | 'safari' | 'farm' | 'prehistoric' | 'halloween' | 'christmas' | 'easter';
export type Weather = 'none' | 'auto' | 'sun' | 'rain' | 'snow';

class SceneSettings {
  public theme: Theme = 'plain';
  public weather: Weather = 'none';
  public dayNight: boolean = false;
  public showProps: boolean = false;
}

class MessageSettings {
  public useDefaultMessages: boolean = true;
  // One message per line. Placeholders: {name} {measure} {value} {target} {percent}
  public customMessages: string = '';
}

class PetAssignment {
  // Species field value → pet type key or family key
  public assignments: Record<string, string> = {}
}

class DataPointStore {
  public measureStartValue: Record<string, number> = {}
}
