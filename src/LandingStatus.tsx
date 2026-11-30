import { ComponentProps, DisplayComponent, FSComponent, Subject, VNode, EventBus } from "@microsoft/msfs-sdk";
import { ApproachDisplay } from "./ApproachDisplay";
import "./LandingStatus.css";
import { LandingStatusEvents } from "./LandingStatusEvents";
import { TouchdownDisplay } from "./TouchdownDisplay";
import { Translate } from './Translate';

enum State {
    Unknown,
    Touched,
    Bouncing,
    Landed,
    Flying,
}

type StatusText = "FLYING" | "LANDING" | "ON_GROUND";

/** Records the peak G over a landing sequence, including bounces. */
class TouchdownGRecorder {

    // ms captured after each ground contact. The sim's G FORCE is smoothed and
    // peaks ~100 ms after contact. Samples before contact are not used: they
    // include the flare, which can exceed a soft touchdown.
    private readonly postWindow = 1000;
    // log G samples around contacts (view with the Coherent GT debugger)
    private readonly debug = false;

    // G at the moment of contact (values are only published on change)
    private lastG = 1.0;
    private captureUntil = 0;

    constructor(private readonly peakG: Subject<number>) {}

    /** Called for every published G FORCE value. */
    public sample(g: number, now = Date.now()): void {
        this.lastG = g;
        if (now <= this.captureUntil) {
            this.log(`G capture ${g.toFixed(2)}`);
            this.raisePeak(g);
        }
    }

    /** First contact of a new landing. */
    public newLanding(now = Date.now()): void {
        this.peakG.set(1.0);
        this.contact(now);
    }

    /** Any ground contact, including bounces. */
    public contact(now = Date.now()): void {
        this.log(`G contact ${this.lastG.toFixed(2)}`);
        this.raisePeak(this.lastG);
        this.captureUntil = now + this.postWindow;
    }

    private raisePeak(g: number): void {
        if (g > this.peakG.get()) {
            this.peakG.set(g);
        }
    }

    private log(msg: string): void {
        if (this.debug) {
            console.log(msg);
        }
    }
}

class LandingController {

    // time on ground to longer be a bounce
    private readonly bounceTime = 3 * 1000;
    private readonly flyingTime = 10 * 1000;

    private state = State.Unknown;
    private bounceCount = 0;
    private onGround: boolean = true;
    private timer: any;
    private isTimerExpired = true;
    private statusText: Subject<StatusText>;
    private bounces: Subject<number>;
    private gRecorder: TouchdownGRecorder;

    constructor(statusText: Subject<StatusText>, bounces: Subject<number>, gRecorder: TouchdownGRecorder) {
        this.statusText = statusText;
        this.bounces = bounces;
        this.gRecorder = gRecorder;
    }

    setTimer(time: number): void {
        clearTimeout(this.timer);
        this.isTimerExpired = false;
        this.timer = setTimeout(() => { this.eventTimerExpiry(); }, time);
    }

    public eventOnGround(onGroundEvent: boolean): void {
        this.onGround = onGroundEvent;
        this.updateState();
    }

    public eventTimerExpiry(): void {
        this.isTimerExpired = true;
        this.updateState();
    }

    public updateState() {
        switch (this.state) {
            case State.Unknown:
                this.state = this.onGround ? State.Landed : State.Flying;
                break;
            case State.Touched:
                if (this.onGround) {
                    if (this.isTimerExpired) {
                        this.state = State.Landed;
                    }
                } else {
                    this.state = State.Bouncing;
                    this.bounceCount += 1;
                    this.setTimer(this.flyingTime);
                }
                break;
            case State.Bouncing:
                if (this.onGround) {
                    this.state = State.Touched;
                    this.setTimer(this.bounceTime);
                    this.gRecorder.contact();
                } else {
                    if (this.isTimerExpired) {
                        this.state = State.Flying;
                    }
                }
                break;
            case State.Landed:
                if (!this.onGround) {
                    this.state = State.Flying;
                }
                break;
            case State.Flying:
                if (this.onGround) {
                    this.state = State.Touched;
                    this.setTimer(this.bounceTime);
                    this.bounceCount = 0;
                    this.gRecorder.newLanding();
                }
                break;
            default:
                console.error("Invalid state: " + this.state);
        }
        this.updateStatusText();
        this.updateBounces();
    }

    private updateStatusText() {
        switch (this.state) {
            case State.Flying:
                this.statusText.set("FLYING");
                break;
            case State.Touched:
            case State.Bouncing:
                this.statusText.set("LANDING");
                break;
            case State.Unknown:
            case State.Landed:
                this.statusText.set("ON_GROUND");
                break;
            default:
                console.error("Invalid state: " + this.state);
        }
    }

    private updateBounces() {
        this.bounces.set(this.bounceCount);
    }
}

interface LandingProps extends ComponentProps {
    bus: EventBus;
}

export class LandingStatus extends DisplayComponent<LandingProps> {

    private statusText = Subject.create<StatusText>("ON_GROUND");
    private bounces = Subject.create<number>(0);
    private peakG = Subject.create<number>(1.0);

    private readonly gRecorder = new TouchdownGRecorder(this.peakG);
    private readonly controller = new LandingController(this.statusText, this.bounces, this.gRecorder);
    private readonly statusRef = FSComponent.createRef<HTMLElement>();
    private readonly approachRef = FSComponent.createRef<HTMLElement>();
    private readonly touchdownRef = FSComponent.createRef<HTMLElement>();

    constructor(props: LandingProps) {
        super(props);

        const tdEvents = props.bus.getSubscriber<LandingStatusEvents>();
        tdEvents.on("on_ground").whenChanged().handle((onGround) => {
            this.controller.eventOnGround(onGround);
        });
        tdEvents.on("gforce").withPrecision(2).handle(g => {
            this.gRecorder.sample(g);
        });
    }

    public render(): VNode {
        return (
            <div id="LandingStatus">
                <div ref={this.statusRef} id="Status">
                    {Translate.text(this.statusText.get())}
                </div>
                <div ref={this.approachRef} style="display: none;">
                    <ApproachDisplay bus={this.props.bus} />
                </div>
                <div ref={this.touchdownRef} style="display: block;">
                    <TouchdownDisplay bus={this.props.bus} bounces={this.bounces} peakG={this.peakG} />
                </div>
            </div>
        );
    }

    public onAfterRender(node: VNode): void {
        super.onAfterRender(node);
        this.statusText.sub(statusText => {
            if (statusText === "FLYING") {
                this.approachRef.instance.style.display = "block";
                this.touchdownRef.instance.style.display = "none";
            } else {
                this.approachRef.instance.style.display = "none";
                this.touchdownRef.instance.style.display = "block";
            }

            this.statusRef.instance.innerText = Translate.text(statusText);
            if (statusText === "LANDING") {
                this.statusRef.instance.style.animation = "landing 1s";
            } else if (statusText === "FLYING") {
                this.statusRef.instance.style.animation = "flying 1s";
            } else {
                this.statusRef.instance.style.animation = "on-ground 1s";
            }
        }, true); // initialNotify: apply the current state, which may have changed before render
    }
}
