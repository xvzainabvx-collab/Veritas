pragma circom 2.0.0;
include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";
// Proves: committed CGPA (x100) >= public threshold, without revealing CGPA or salt.
template CgpaGte() {
    signal input cgpaX100;   // private
    signal input salt;       // private
    signal input threshold;  // public
    signal input commitment; // public: Poseidon(cgpaX100, salt), bound into the issuer-signed credential metadata
    component range = Num2Bits(10); range.in <== cgpaX100;   // 0..1023, so the comparator is sound
    component tr = Num2Bits(10); tr.in <== threshold;
    component h = Poseidon(2); h.inputs[0] <== cgpaX100; h.inputs[1] <== salt;
    h.out === commitment;
    component ge = GreaterEqThan(10); ge.in[0] <== cgpaX100; ge.in[1] <== threshold;
    ge.out === 1;
}
component main {public [threshold, commitment]} = CgpaGte();
