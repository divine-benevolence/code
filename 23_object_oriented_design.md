---
title: "Object-Oriented & Low-Level Design"
description: "The low-level design round: a five-step method (requirements, entities, relationships, interfaces, extension), the parking lot worked end to end, the handful of design patterns that matter in interviews (strategy, state, observer, factory), and how LLD questions appear for ML engineers."
related:
  - { id: dp-solid, why: "SOLID principles with examples, the vocabulary interviewers use to judge a class design." }
  - { id: dp-strategy, why: "The Strategy pattern in depth: the most useful pattern in LLD rounds." }
  - { id: dp-state, why: "The State pattern, for vending machines, elevators and order workflows." }
  - { id: dp-observer, why: "The Observer pattern, for notifications and event systems." }
  - { id: swe-oop, why: "OOP and functional design in Python, from the Software Engineering guide." }
---

# Object-Oriented & Low-Level Design

> **The one-sentence version:** a low-level design round checks whether your classes would survive the next feature request. Pin down requirements, name the entities and their relationships, put an **interface** at every point where behaviour will vary, and show the extension working before you run out of time.

**Reach for it when the problem says:**

<ul class="cues">
<li>design a parking lot / elevator / vending machine</li>
<li>design a library / hotel / ride-sharing system (classes)</li>
<li>class diagram, entities</li>
<li>make it extensible</li>
<li>design a rate limiter / logger / cache as a class</li>
<li>design an ML pipeline's components</li>
</ul>

## The five steps

| Step | Time | What you produce |
|---|---|---|
| **1. Requirements** | 5 min | A short list of use cases and explicit non-goals. "Multiple levels? Vehicle sizes? Payments? Concurrency?" |
| **2. Entities** | 5 min | Nouns → classes: `ParkingLot`, `Level`, `Spot`, `Vehicle`, `Ticket` |
| **3. Relationships** | 5 min | has-a (composition), is-a (inheritance, sparingly), uses (dependency) |
| **4. Interfaces** | 15 min | Method signatures and the code for the core flow (`park`, `leave`) |
| **5. Extension** | 10 min | Show a new requirement fitting in: a new vehicle, a new fee rule, a new spot-assignment policy |

<figure class="plate" data-plate="lld"><div class="fig"></div><figcaption><b>A parking-lot class diagram.</b> Composition down the left (a lot has levels, a level has spots), a small vehicle hierarchy on the right, and a <code>FeePolicy</code> interface: the one place where pricing rules will change, so the one place that gets an abstraction.</figcaption></figure>

## The parking lot, end to end

```python
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import IntEnum
import itertools

class Size(IntEnum):
    SMALL = 1; MEDIUM = 2; LARGE = 3

@dataclass(frozen=True)
class Vehicle:
    plate: str
    size: Size

@dataclass
class Spot:
    id: str
    size: Size
    vehicle: Vehicle | None = None
    def fits(self, v: Vehicle) -> bool: return self.vehicle is None and v.size <= self.size

class FeePolicy(ABC):                                     # Strategy: pricing varies
    @abstractmethod
    def fee(self, hours: float, size: Size) -> float: ...

class Hourly(FeePolicy):
    def __init__(self, rate): self.rate = rate
    def fee(self, hours, size): return round(self.rate * max(1, hours) * size, 2)

class FlatDaily(FeePolicy):
    def fee(self, hours, size): return 20.0 * (1 + int(hours // 24))

@dataclass
class Ticket:
    id: int
    vehicle: Vehicle
    spot: Spot
    t_in: float

class ParkingLot:
    def __init__(self, spots: list[Spot], policy: FeePolicy):
        self.spots, self.policy, self.active = spots, policy, {}
        self._ids = itertools.count(1)
    def park(self, v: Vehicle, now: float) -> Ticket | None:
        spot = min((s for s in self.spots if s.fits(v)), key=lambda s: s.size, default=None)  # smallest fit
        if spot is None: return None
        spot.vehicle = v
        t = self.active[v.plate] = Ticket(next(self._ids), v, spot, now)
        return t
    def leave(self, plate: str, now: float) -> float:
        t = self.active.pop(plate); t.spot.vehicle = None
        return self.policy.fee(now - t.t_in, t.vehicle.size)

spots = [Spot("A1", Size.SMALL), Spot("A2", Size.MEDIUM), Spot("B1", Size.LARGE)]
lot = ParkingLot(spots, Hourly(2.5))
t1 = lot.park(Vehicle("CAR-1", Size.MEDIUM), now=0)
t2 = lot.park(Vehicle("BIKE-1", Size.SMALL), now=1)
t3 = lot.park(Vehicle("BUS-1", Size.LARGE), now=2)
t4 = lot.park(Vehicle("CAR-2", Size.MEDIUM), now=3)       # nothing left that fits
print(t1.spot.id, t2.spot.id, t3.spot.id, t4)
print(lot.leave("CAR-1", now=3.5), lot.leave("BUS-1", now=2.5))
lot.policy = FlatDaily()                                    # extension: swap the strategy
print(lot.leave("BIKE-1", now=30))
```

```text
A2 A1 B1 None
17.5 7.5
40.0
```

<div class="callout say" markdown="1">
"Pricing is the part most likely to change, so I've put it behind a `FeePolicy` interface. Adding weekend rates is a new class, with no edits to `ParkingLot`. That's the open–closed principle. Spot assignment is the next candidate: today it's 'smallest spot that fits', and I'd make it a second strategy if the requirements asked for 'nearest to the exit'."
</div>

## The patterns that matter in interviews

| Pattern | Use it when | Classic question |
|---|---|---|
| **Strategy** | one algorithm or rule will vary (pricing, ranking, retry) | parking fees, rate-limiter algorithms, ride matching |
| **State** | behaviour depends on a mode with legal transitions | vending machine, elevator, order lifecycle, TCP connection |
| **Observer** | others must react to events without coupling | notifications, stock tickers, pub/sub inside a process |
| **Factory** | creation logic varies by type or configuration | vehicles, payment methods, model loaders |
| **Decorator** | add behaviour around a call (logging, caching, retries) | caching a service, metrics wrappers |
| **Command** | operations must be queued, logged or undone | text editor undo, job queues |
| **Singleton** | almost never; say why you avoided it | "use dependency injection instead" |

<div class="callout pitfall" markdown="1">
**Inheritance for everything.** Deep hierarchies (`ElectricSUV extends SUV extends Car extends Vehicle`) break as soon as a second axis of variation appears. Prefer composition and small interfaces; use inheritance for genuine is-a relationships with shared behaviour.
</div>

## LLD for ML engineers

ML-flavoured LLD asks for the same skills with different nouns. *Design the classes for a training pipeline* (a `Dataset` interface, `Transform`s composed in a pipeline, a `Trainer` that takes `Callback`s, which is Observer), *design a feature store client*, *design a model registry*, or *design an inference server's request batcher*. Show that models, data sources and metrics are pluggable behind interfaces, and that the training loop does not know which concrete ones it is running. The [Design Patterns](https://divine-benevolence.github.io/design-patterns/) guide has these as worked patterns (pipeline, serving, orchestrator–worker).

<div class="callout ai" markdown="1">
LLD survives the AI era well, because the hard part is judgment: which seams to create and which to leave out. If AI is allowed, use it to type the boilerplate (dataclasses, enums, test scaffolding) once **you** have drawn the classes and stated the interfaces.
</div>

## Key Takeaways

- Requirements → entities → relationships → interfaces → extension, with explicit non-goals.
- Put an interface exactly where behaviour will vary; do not abstract what will not change.
- Strategy, State, Observer and Factory cover most interview LLD questions.
- Prefer composition to inheritance; justify every hierarchy.
- Show an extension working: it is the evidence that the design is good.

## Check Yourself

<details class="check" markdown="1"><summary>For a vending machine, which pattern fits, and what are the states?</summary>

State: `Idle`, `HasMoney`, `Dispensing`, `OutOfStock`. Each state class implements `insert_coin`, `select` and `refund`, and returns the next state, so illegal actions, such as selecting before paying, are handled in one place instead of by flags scattered across methods.
</details>

<details class="check" markdown="1"><summary>How would you add concurrency safety to <code>ParkingLot.park</code> if two gates call it at once?</summary>

The check-then-assign sequence (find a fitting spot, then set its vehicle) is a race. Guard it with a lock, or per-level locks to reduce contention. Alternatively keep a thread-safe queue of free spots per size and pop from it atomically. See [chapter 24](24_concurrency.md).
</details>

<details class="check" markdown="1"><summary>What is the open–closed principle, in one sentence, with an example from this chapter?</summary>

Code should be open for extension but closed for modification: adding `FlatDaily` pricing required a new class and no change to `ParkingLot`.
</details>

## References

| Source | What it covers |
|---|---|
| Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software* (Addison-Wesley, 1994) | Strategy, State, Observer, Factory, Command, Decorator |
| Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices* (Prentice Hall, 2002) | The SOLID principles |
| [Python docs: abc](https://docs.python.org/3/library/abc.html) and [dataclasses](https://docs.python.org/3/library/dataclasses.html) | Interfaces and data classes in Python |

**Next:** [Concurrency in Interviews →](24_concurrency.md)
