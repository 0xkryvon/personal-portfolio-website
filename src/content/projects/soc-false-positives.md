---
title: Fewer false alarms in a SOC
summary: Machine learning against threshold rules for triaging security alerts, compared on 2.5 million public network flows.
order: 4
status: complete
repo: https://github.com/0xkryvon/soc-fp-reduction-cicids2017
commit: 35a1494ed5df8084571f1e0bf0e25eb6cbc1bf6f
stack: [Python, scikit-learn, XGBoost, Elasticsearch, Kibana]
credits:
  - name: CICIDS2017, Canadian Institute for Cybersecurity
    url: https://www.unb.ca/cic/datasets/ids-2017.html
    for: the public dataset
---

## Problem

Analysts in a security operations centre spend much of their day dismissing alerts that turn out to be nothing. Simple threshold rules are easy to explain, but a strict rule buries the team and a loose one misses attacks.

During a one-month internship at ENAGEO, I tested whether models that combine many signals do better. The study uses a public dataset only. No company traffic or internal system was involved.

## Approach

I cleaned CICIDS2017 down to 2,520,691 labelled network flows, about 17% of them attacks, and compared four detectors on the same data:

- **Rules:** four rate and flag thresholds, learned from normal traffic.
- **Random Forest** and **XGBoost:** trained on labelled flows.
- **Isolation Forest:** trained on normal traffic only, so it never sees an attack beforehand.

To compare them fairly, I set each cutoff on separate validation data, aiming to flag 5% of normal traffic. The 504,139 test flows were kept out of training and out of that choice.

I also removed the destination port. In this dataset it gives away which attack is running, and a model that leans on it learns the lab setup instead of the attack.

## Architecture

- **Notebooks**, numbered in order, cover exploration, cleaning, training, comparison and impact.
- **A small Python package** holds what they share: preprocessing, the rules, the models and the metrics. Seventeen unit tests cover it.
- **The dashboard** is a local Elasticsearch and Kibana stack. Every test flow is indexed with its true label and each detector's verdict and score, so a wrong call can be opened and inspected.

## Results

- **The models find the attacks.** Random Forest caught 85,143 of 85,148, and XGBoost 85,145. The rules caught 507.
- **At the same 5% target, false alarms drop by only a fifth**, from 26,300 to 20,929. The target sets that number more than the model does.
- **The cutoff matters most.** At its default cutoff, Random Forest raised 475 false alarms on the same test flows. On the validation data it still caught 99.8% of attacks there. I did not record its detection rate on the test set at that setting.
- **Learning without labels is harder.** Isolation Forest caught 41% of attacks. It did flag 10 of 13 very rare ones, but 13 examples prove little.

## Limitations

- **The scores are optimistic.** Flows were split at random, so traffic from one attack can appear in both training and test data. Splitting by day would be a harder and fairer test.
- **The rules are a weak opponent.** They are four simple thresholds, not a tuned Suricata rule set.
- **Rare attacks stay difficult.** When naming the attack type, the model scored well on common families and poorly on web attacks and bots.
- **This is not a live SOC.** The flows are lab traffic, processed in one batch, and nobody has triaged real alerts with it.
