"""Render the controls audit from recorded evidence; requires matplotlib and numpy."""
import json, math, base64, html
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
ROOT=Path(__file__).resolve().parents[1]
E=ROOT/'reports/evidence/MANUAL-CONTROLS-2026-11-27'
j=json.loads((E/'cub.json').read_text(encoding='utf-8-sig'))
inp=json.loads((E/'input-details.json').read_text(encoding='utf-8-sig'))

def run(condition='cruise',axis='pitch',raw=.1,expo=0,name=None):
    return next(r for r in j['runs'] if (r.get('name')==name if name else not r.get('name') and r['condition']==condition and r['axis']==axis and r['raw']==raw and r['expo']==expo))
def delta(r,field):
    b=run(name='long-baseline') if r.get('name') else run(r['condition'],r['axis'],0,0)
    ts=np.array([x['t'] for x in r['rows']]); bs=np.array([x['t'] for x in b['rows']])
    return ts,np.array([x[field] for x in r['rows']])-np.interp(ts,bs,[x[field] for x in b['rows']])

summary={'revision':j['revision'],'conditions':[],'input':inp,'scope':'Audit only; production files unchanged.'}
for cond in ['approach','cruise','fast']:
    for axis in ['pitch','roll']:
        for expo in [0,.5,.7]:
            r=run(cond,axis,.1,expo);t,d=delta(r,'pitch' if axis=='pitch' else 'bank');_,rate=delta(r,'q' if axis=='pitch' else 'p')
            summary['conditions'].append(dict(condition=cond,axis=axis,expo=expo,peakAttitudeDeg=float(max(abs(d))),peakRateDegS=float(max(abs(rate))),atHalfSecondDeg=float(np.interp(.5,t,d))))
summary['trim']={}
for name in ['trim-002','trim-0002']:
    t,d=delta(run(name=name),'pitch');summary['trim'][name]={'peakPitchDeg':float(max(abs(d))),'timePeakS':float(t[np.argmax(abs(d))])}
b=run();r=run(name='substeps-double')
summary['convergenceMaxPitchDifferenceDeg']=max(abs(x['pitch']-y['pitch']) for x,y in zip(b['rows'],r['rows']))
t,d=delta(run(name='long-pitch'),'pitch');peaks=[{'t':float(t[i]),'d':float(d[i])} for i in range(1,len(d)-1) if (d[i]-d[i-1])*(d[i+1]-d[i])<0]
summary['longPitchExtrema']=peaks
summary['periodSeconds']=peaks[4]['t']-peaks[2]['t']
summary['halfAmplitudeSeconds']=summary['periodSeconds']*math.log(2)/math.log(peaks[2]['d']/peaks[4]['d'])
(E/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8')

colors=['#a3472e','#247a88','#6554a0']
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':10,'axes.spines.top':False,'axes.spines.right':False,'axes.grid':True,'grid.alpha':.2,'figure.facecolor':'#faf9f5','axes.facecolor':'#faf9f5'})
fig,ax=plt.subplots(3,2,figsize=(13.8,13),layout='constrained')
x=np.linspace(0,.30,301);s=np.maximum(0,(x-.04)/.96)
for e,c in zip([0,.5,.7],colors):ax[0,0].plot(x*100,((1-e)*s+e*s**3)*100,color=c,label=f'Expo {e:g}')
ax[0,0].set(title='HOTAS mapping: default is linear beyond 4% deadzone',xlabel='Physical stick travel (%)',ylabel='Control command (%)');ax[0,0].legend()
for e,c in zip([0,.5,.7],colors):
    t,y=delta(run(expo=e),'pitch');ax[0,1].plot(t,y,color=c,label=f'Expo {e:g}')
    t,y=delta(run(axis='roll',expo=e),'bank');ax[1,0].plot(t,y,color=c,label=f'Expo {e:g}')
for a in [ax[0,1],ax[1,0]]:a.axvspan(0,.5,color='#777777',alpha=.10,label='Input held');a.set_xlim(0,4);a.legend(loc='upper right')
ax[0,1].set(title='Pitch: 10% stick held for 0.5 s at cruise',xlabel='Seconds',ylabel='Pitch change vs untouched flight (deg)')
ax[1,0].set(title='Roll: same physical stick pulse',xlabel='Seconds',ylabel='Bank change vs untouched flight (deg)')
for name,label,c in [('long-pitch','Linear',colors[0]),('long-pitch-expo05','Expo 0.5',colors[1])]:
    t,y=delta(run(name=name),'pitch');ax[1,1].plot(t,y,label=label,color=c)
ax[1,1].set(title='Pitch settles through a ~20 s decaying oscillation',xlabel='Seconds after pulse begins',ylabel='Pitch change (deg)',xlim=(0,60));ax[1,1].legend()
for name,label,c in [('trim-002','Current trim click: +0.020',colors[0]),('trim-0002','Fine trim example: +0.002',colors[1])]:
    t,y=delta(run(name=name),'pitch');ax[2,0].plot(t,y,color=c,label=label)
ax[2,0].set(title='Trim: persistent elevator bias, throttle unchanged',xlabel='Seconds',ylabel='Pitch change (deg)',xlim=(0,20));ax[2,0].legend()
for axis,field,c in [('pitch','q',colors[0]),('roll','p',colors[1]),('yaw','r',colors[2])]:
    r=run(name='rate-'+axis);t,y=delta(r,field);ax[2,1].plot(t,y,color=c,label=axis)
ax[2,1].set(title='Free response to a 5 deg/s angular-rate disturbance',xlabel='Seconds',ylabel='Angular rate change (deg/s)',xlim=(0,4));ax[2,1].legend()
fig.suptitle('Wingwright reference Cub — measured manual-control response\nCurrent remote 9d0b8bbeb · default load · no wind · no assistance during response tests',fontsize=16)
fig.savefig(E/'response-charts.png',dpi=160);fig.savefig(E/'response-charts.svg');plt.close(fig)
# Compact shareable figure for the chat.
fig,axes=plt.subplots(1,2,figsize=(12,4.4),layout='constrained')
for e,c in zip([0,.5,.7],colors):
    t,y=delta(run(expo=e),'pitch');axes[0].plot(t,y,color=c,label=f'Expo {e:g}')
axes[0].axvspan(0,.5,color='gray',alpha=.12);axes[0].set(title='Same 10% HOTAS pitch input, held 0.5 s',xlabel='Seconds',ylabel='Pitch change (degrees)',xlim=(0,4));axes[0].legend()
for name,label,c in [('trim-002','Current trim click (+0.020)',colors[0]),('trim-0002','Fine trim example (+0.002)',colors[1])]:
    t,y=delta(run(name=name),'pitch');axes[1].plot(t,y,color=c,label=label)
axes[1].set(title='A single persistent trim adjustment',xlabel='Seconds',ylabel='Pitch change (degrees)',xlim=(0,20));axes[1].legend()
fig.suptitle('Reference Cub at cruise · unassisted response relative to untouched flight',fontsize=14)
fig.savefig(E/'precision-summary.png',dpi=160);plt.close(fig)

def table(headers,rows):
    return '<table><thead><tr>'+''.join('<th>'+html.escape(str(x))+'</th>' for x in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+html.escape(str(v))+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table>'
def src(file,line):
    return f'<code>{file}:{line}</code>'
rows=[]
for cond in ['approach','cruise','fast']:
    st=next(s for s in j['static'] if s['label']==cond)
    vals=[next(s for s in summary['conditions'] if s['condition']==cond and s['axis']=='pitch' and s['expo']==e) for e in [0,.5,.7]]
    rows.append([cond,f'{st["V"]:.2f}',f'{st["flap"]:.2f}',*[f'{v["peakAttitudeDeg"]:.2f} / {v["peakRateDegS"]:.2f}' for v in vals]])
conditions=table(['Flight condition','Speed (m/s)','Flap fraction','Linear: pitch deg / deg/s','Expo .5: deg / deg/s','Expo .7: deg / deg/s'],rows)
staticrows=[]
for st in j['static']:
    staticrows.append([st['label'],f'{st["derivatives"]["pitchRotation"]["pitchUp"]:.0f}',*[f'{st["damping"][a]["NmPerRadS"]:.0f}' for a in ['pitch','roll','yaw']]])
static_table=table(['Condition','Pitch stiffness Nm/rad','Pitch damping Nm/(rad/s)','Roll damping','Yaw damping'],staticrows)
img=base64.b64encode((E/'response-charts.png').read_bytes()).decode()
report=f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wingwright manual controls audit · reference Cub</title>
<style>body{{margin:0;background:#faf9f5;color:#22313a;font:17px/1.6 system-ui,sans-serif}}main{{max-width:1100px;margin:auto;padding:40px 32px 80px}}h1{{font-size:40px;line-height:1.15}}h2{{margin-top:40px}}h3{{margin-top:28px}}.lead{{font-size:21px}}.meta{{color:#59666d}}.box{{padding:18px 24px;background:#e8f0ed;border-left:4px solid #247a88}}table{{border-collapse:collapse;width:100%;font-size:14px;margin:22px 0}}td,th{{padding:10px;border-bottom:1px solid #cbd0cf;text-align:left}}th{{background:#e8ece8}}code{{font-size:13px;overflow-wrap:anywhere}}img{{width:100%;height:auto}}a{{color:#1c6875}}li{{margin:8px 0}}.small{{font-size:14px}}@media print{{main{{padding:0}}h2,h3{{break-after:avoid}}table,img{{break-inside:avoid}}}}</style><main>
<p class="meta">Engineering audit · started 27 November, completed 28 November 2026</p><h1>Why the reference Cub feels difficult to fly precisely</h1>
<p class="lead">Linear HOTAS defaults, coarse trim and movement-acquisition defects are confirmed. The Cub has strong aerodynamic damping and restoring pitch stiffness; the measurements do not justify adding artificial mass or blanket damping.</p>
<div class="box"><strong>Recommended order:</strong> repair movement acquisition and trim-wheel tracking; make fine trim available; offer and test a soft-center HOTAS preset. Then judge whether an optional pitch-rate assist is desirable. Do not change the aircraft physics merely to soften the joystick.</div>
<h2>Scope and reproducibility</h2><p>Fresh managed checkout of <code>origin/master</code>, revision <code>{j['revision']}</code> (26 November), branch <code>codex/wingwright-controls-audit</code>. This audit adds instruments and evidence only; no production controls, solver coefficients, generated game files or saved user preferences were changed.</p>
<p>Primary aircraft: <code>builds/cub_2026-09-20_corrected.json</code>, the repository’s validated Cub, loaded through <code>_load_build.js</code> so the editor/join/energy transformations match the game’s load chain. Reference Cessna static derivatives provide a secondary check. This is the named default build/load, not a capture of your personal save or HOTAS calibration.</p>
<p>47 Cub response runs: positive/negative pulses, linear/expo comparisons, approach/cruise/fast flight, persistent trim changes, angular-rate disturbances, 60-second pitch decay, and numerical timestep checks. Conditions: ISA sea-level air, no wind, well clear of terrain, undamaged elastic structure, default load, normal engine/propeller effects. Damage progression is disabled for this handling audit. A fixture controller settles each condition for 90 seconds, then is completely removed: all response runs are open loop, with identical initial snapshots and frozen throttle/trim except for the prescribed command. Curves are applied using the production <code>mapBinding</code> function, after which the command goes straight to the solver; device-acquisition behavior is tested separately.</p>
<p>Accepted starts had speed error below 0.002 m/s, vertical speed below 0.007 m/s and yaw rate below 0.007 deg/s. Plotted response is the difference from an untouched flight from the same snapshot. The no-input cruise baseline drifts less than 0.02° in pitch over 60 seconds. Initial static-rest trim was rejected as a dynamic start because it did not account for the loaded flexible shape; it is retained only for the clearly labeled prescribed-flow derivative measurements. All plotted response runs use the settled starts.</p>
<h2>1. HOTAS curves: linear by default</h2><p><code>input.js</code> creates bindings with <code>dead:0.04, expo:0, gain:1</code>. Outside the rescaled deadzone, the response is <code>y=(1-e)x+e*x³</code>. Thus e=0 is linear; e&gt;0 is an odd-symmetric, soft-center curve. It preserves the endpoints at gain 1 and introduces no temporal delay. The “expo” slider already exposes it.</p>
<p>A raw 10% stick position maps to 6.25% command with the default deadzone, 3.14% at expo .5, and 1.89% at expo .7. Full stick still maps to full command in all three cases. “Sensitivity” is a separate gain: turning it down also reduces maximum authority. The 4% deadzone itself removes a small region of useful travel; calibration should set the smallest stable deadzone for the actual hardware.</p>
<p>This is consistent with the purpose of nonlinear flight-simulator curves described in <a href="https://developer.x-plane.com/2018/09/joystick-features-coming-in-x-plane-11-30/">Laminar Research’s response-curve documentation</a>: more physical travel devoted to fine corrections, less to extremes. Sims support linear settings too; there is no universal mandatory curve.</p>
<h2>2. The same hand movement produces a much smaller correction with expo</h2><p>Each pulse is 10% physical stick travel for 0.5 seconds. These are peak attitude changes and peak angular rates over the first 12 seconds, relative to the no-input baseline. “Approach” means level flight at the approach speed and landing flap setting, not a simulated descending landing approach.</p>{conditions}
<p>At cruise, the linear pitch pulse produces 3.26° peak change and 6.90°/s peak rate; expo .5 gives 1.65° and 3.48°/s. Expo .7 gives 0.99° and 2.10°/s. A 20% linear pitch pulse instead produces 8.47° and 18.08°/s. Small differences in physical stick motion therefore matter.</p>
<p>For roll at cruise, the linear 10% pulse produces about 4.34° bank at 0.5 seconds and 9.96°/s peak roll rate. Expo .5 roughly halves the rate. The later 8.78° bank maximum is not continued high roll rate: coordinated-turn, yaw and spiral behavior continue after the aileron returns to trim. Releasing aileron is not a wings-level command.</p>
<img alt="Measured input curves, pitch and roll pulses, long pitch decay, trim response and angular-rate decay" src="data:image/png;base64,{img}">
<h2>3. Trim is a major precision issue</h2><p>The elevator trim button increments the final elevator command by <code>0.02</code>, independent of the HOTAS expo curve. At cruise, one held 0.02 bias produces a peak 6.16° pitch change at 5.62 seconds. A ten-times-finer 0.002 bias produces 0.63°. This is a persistent change of equilibrium, not the same maneuver as the short stick pulse; the comparison is intended to show trim resolution, not rate command accuracy.</p>
<p>The code represents trim as an input-side elevator bias, not a modeled trim tab or adjustable stabilizer. Turning up stick expo therefore does not make trim finer. Recommend a fine trim step around 0.002–0.005 as a prototype, with accelerated repeat for large adjustments, then flight-test approach and cruise. A no-numpad binding and a visible trim readout should accompany it.</p>
<h2>4. Confirmed input defects</h2><ul>
<li><strong>Slow takeover can be ignored.</strong> Ownership changes only if the mapped axis moves more than 0.02 between consecutive render samples. Moving from center to 60% travel over one second after <code>seed()</code> yields zero pitch command at 60 and 120 Hz in the synthetic tests. At 30 Hz the exact threshold can be crossed through floating-point rounding. This is frame-rate-dependent intent detection.</li>
<li><strong>This is not continuous quantization of an already-owned stick.</strong> Once the device owns a primary axis, small readings are passed through. The defect applies after seeding, keyboard/mouse ownership, and other acquisition situations.</li>
<li><strong>Trim wheels are worse.</strong> The trim value is applied only on a frame marked “moved.” A smooth 0→0.6 trim-wheel movement over one second leaves trim at zero at 60/120 Hz, even though the underlying axis is bound. This can make deliberate fine trim ineffective and a quicker movement suddenly large.</li>
<li><strong>Disconnect returns to stale keyboard state.</strong> In the reproduction, a hardware throttle at 0.8 returns to the earlier keyboard/seed value 0.4 when the device disappears. Centered controls go back to the keyboard state too. This is not the main twitchiness cause, but it needs an explicit policy and notification.</li></ul>
<p>Fix acquisition using accumulated displacement relative to a stable reference, noise hysteresis and explicit ownership. Once a trim axis owns its action, apply its calibrated reading continuously. Do not merely lower the one-frame threshold: that remains dependent on sample rate and risks noisy devices stealing control. Re-test acquisition after applying expo, since the mapped movement becomes smaller near center.</p>
<h2>5. Inertia, damping and stability audit</h2><p>The Cub has 97 mass nodes and total modeled mass 477.30 kg. Direct summation of the node inertia tensor gives approximately 1,094 kg·m² about the longitudinal axis and 1,071 kg·m² about the pitch axis in the reset geometry. These agree with the generator’s published plant inertias. The tensor is positive definite; there is no detected zero-inertia or unit-scale collapse. This checks internal consistency, not correspondence with a particular real Cub’s measured inertia.</p>
<p>Prescribed-flow central differences with ±0.001 perturbations produce the following local derivatives. Negative pitch stiffness is restoring; negative rate derivatives oppose rotation. Roll/pitch/yaw labels below refer to their corresponding world-axis torque derivatives in the nearly level test pose.</p>{static_table}
<p>At cruise, the local rate-only time constants I/|dM/dω| are about 0.08 s in roll, 0.41 s in pitch and 1.40 s in yaw. These are local diagonal estimates, not full coupled aircraft settling times. The reference Cessna also has damping of the correct sign at all three measured speeds. Damping magnitude grows with speed in both aircraft.</p>
<p>The actual free-flight rate kicks confirm damping: an initial +5°/s pitch-rate disturbance falls to about +3.28°/s after 0.12 s and crosses through −0.36°/s by 0.52 s. A roughly 5°/s roll-rate disturbance is down to about 1.09°/s after 0.12 s and almost zero by 0.52 s. This is not an aircraft with absent rate damping. Yaw has a coupled oscillatory decay rather than a simple exponential.</p>
<p>After the pitch pulse, a slower oscillation remains: extrema near +1.12° at 20.82 s, −0.73° at 30.87 s, +0.49° at 41.02 s and −0.32° at 51.12 s. Its approximate period is {summary['periodSeconds']:.1f} s and late-envelope half-amplitude time is {summary['halfAmplitudeSeconds']:.1f} s. This is phugoid-like exchange between speed and flight path, not proof of unstable short-period pitch. It can still demand skill from a pilot who chases every pitch excursion.</p>
<p>The aero solver obtains rate damping from each strip’s local node velocity; structural damping explicitly removes the rigid-body motion before damping deformation. There is no justification here for restoring a global artificial angular damper. We did not establish an absolute real-aircraft handling-quality match: that requires appropriate full-scale response/inertia reference data, and a scaled RC Cub is not an acceptable substitute.</p>
<h2>6. Authority and visual feedback</h2><p>Manual axes write directly into <code>ctl.de/da/dr</code>, clamped to ±1. The autopilot’s ordinary limits are much smaller (nominal elevator −0.30/+0.35, aileron ±0.30, with phase-specific exceptions), and it also uses feedback and slew limits. Good autopilot behavior therefore does not validate full-range manual handling.</p>
<p>The drawn travel table uses 28° elevator, 25° aileron and 27° rudder. It is explicitly visual-only; aerodynamic effectiveness is separately calibrated through <code>genTauAt</code>. That deserves a physical control-authority validation, but it is not evidence that an omitted degrees/radians conversion should simply be inserted. Doing so would alter every aircraft and invalidate existing tuning.</p>
<p>The visual linkage has two low-pass stages, each with τ=0.15 s. At 60 Hz a step reaches 50% of drawn deflection after about 0.23 s and 90% after 0.55 s, while physics receives the command directly. This is a confirmed feedback mismatch, especially for watching the stick or control surfaces; it is not a measured delay of the horizon. Cockpit horizon leveling is a stateless attitude blend, not a temporal filter. Recommend matching manual-mode visual controls to the actual input promptly, rather than making the physics wait for the animation.</p>
<h2>7. Numerical and existing-test checks</h2><p>The existing <code>test_input.js</code> gate passes <strong>128/128</strong>. Its tests do not cover the slow-acquisition/trim-wheel scenarios above. All 47 response runs remained finite. Doubling the solver substeps changes the 12-second cruise pulse pitch trace by at most <strong>{summary['convergenceMaxPitchDifferenceDeg']:.6f}°</strong>; halving the outer physics step gives consistent results.</p>
<p>A deliberate unsupported 1/30-second outer physics step with unchanged substep count changes the result substantially. This is a stress finding, not a 30-FPS gameplay bug: the inspected page loop always advances physics in 1/60-second steps, taking two at 30 FPS. Device sampling occurs per rendered frame, which is why the ownership defect above genuinely is frame-rate-sensitive. No physical HOTAS, OS driver, end-to-end display latency or human pilot trial was measured. The full release gate battery was not run: this is an audit with no production changes, not a release-validation claim.</p>
<h2>Recommended implementation sequence</h2><ol>
<li><strong>Correct acquisition and continuous trim-wheel tracking.</strong> Add regressions at 30/60/120 Hz, with linear/expo curves, seed, keyboard override and reconnect. Maintain high resolution after ownership; distinguish intentionally moving controls from device noise.</li>
<li><strong>Provide fine elevator trim and a soft-center preset.</strong> Prototype pitch expo 0.5–0.7 and roll expo 0.3–0.5, gain 1, and a hardware-calibrated deadzone. Do not silently overwrite existing profiles. Present these as starting settings for short-throw HOTAS hardware, not universal realism settings.</li>
<li><strong>Improve calibration and feedback.</strong> Capture minimum/center/maximum, show raw and final commands plus trim, make sensitivity versus curve labels explicit, and remove misleading manual-mode linkage lag.</li>
<li><strong>Re-test precision tasks before changing physics.</strong> Track a ±1–2° pitch target, trim to a selected airspeed, establish/exit a shallow bank, and fly a stabilized approach. Compare overshoot, reversal count, workload and success with the same aircraft/load/weather. Human validation is still required for the final feel.</li>
<li><strong>Optional assistance after the above.</strong> A modest, explicitly selected pitch-rate damper can reduce workload while preserving direct flying. A separate beginner attitude-command mode can provide wings-level recovery and envelope-aware limits. Neither is a substitute for the input fixes, and neither is necessary to make the existing HOTAS path much more precise.</li></ol>
<h2>Evidence and source map</h2><p>Run from repository root:</p><pre>node flyDiy/tools/manual_controls_audit.js cub
node flyDiy/tools/manual_controls_audit.js metal --static
node flyDiy/tools/manual_controls_input_audit.js
node flyDiy/tools/test_input.js
python flyDiy/tools/manual_controls_report.py</pre>
<p class="small">Plot renderer requires matplotlib/numpy. Runtime instrument uses existing repository libraries. <code>cub.json</code> contains static derivatives, accepted trim histories and all response traces; <code>input-details.json</code> contains synthetic input reproductions; <code>summary.json</code> contains plotted metrics. All are under <code>reports/evidence/MANUAL-CONTROLS-2026-11-27/</code>. Report charts are embedded so this HTML can be opened independently.</p>
<ul class="small"><li>{src('src/viewer/input.js',213)}: keyboard rates and trim step; lines 241–255: curve; 303: default binding; 640: handover; 698: movement threshold; 776: trim-wheel gating; 796: final controls.</li><li>{src('src/viewer/input_panel.js',262)}: expo and sensitivity UI.</li><li>{src('src/core/30_solver.js',3635)}: local strip velocity; 3665–3694: control effectiveness; 4187: deformation-only damping; 4980: probe with angular velocity.</li><li>{src('src/core/60_gen_spec.js',1720)}: visual travel contract; 5540: calibrated hinge effectiveness.</li><li>{src('src/core/39b_servos.js',50)}: autopilot limits and feedback, not a manual actuator model.</li><li>{src('src/core/50_model_codec.js',250)} and {src('src/viewer/app.js',2976)}: visual-only linkage; app.js 22915 onward: fixed-rate physics.</li></ul>
<p class="small">External context: <a href="https://www.x-plane.com/manuals/desktop/">X-Plane desktop manual</a>; <a href="https://developer.x-plane.com/2018/09/joystick-features-coming-in-x-plane-11-30/">Laminar Research on response curves</a>; <a href="https://ntrs.nasa.gov/citations/19800012832">NASA TP-1588 on control delay and pilot-induced oscillations</a>. NASA’s tested configuration was a Shuttle-orbiter simulation; it motivates avoiding added delay, not a numerical Cub tuning target. None of the measured Wingwright numbers above is represented as a real-Cub flight-test measurement.</p>
</main></html>'''
# Correct table prose uses measured interpolation, never a hand-entered half-second value.
roll_half=next(s for s in summary['conditions'] if s['condition']=='cruise' and s['axis']=='roll' and s['expo']==0)['atHalfSecondDeg']
report=report.replace('about 4.34° bank',f'about {roll_half:.2f}° bank')
(ROOT/'reports/wingwright-manual-controls-audit-2026-11-28.html').write_text(report,encoding='utf8')
print(json.dumps({'runs':len(j['runs']),'convergenceDeg':summary['convergenceMaxPitchDifferenceDeg'],'periodS':summary['periodSeconds'],'halfAmplitudeS':summary['halfAmplitudeSeconds'],'report':str(ROOT/'reports/wingwright-manual-controls-audit-2026-11-28.html')},indent=2))
