// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Futarchy: "vote on values, bet on beliefs." Two prediction pools (YES-implemented vs NO) on a metric.
// The side with more capital decides the policy. Winners split the losing pool pro-rata.
contract ArcFutarchy {
    enum Outcome { Pending, Yes, No }
    struct Decision { address admin; string question; uint256 yesPool; uint256 noPool; uint256 endTime; Outcome resolved; bool decisionYes; uint256 createdAt; }
    Decision[] public decisions;
    mapping(uint256 => mapping(address => uint256)) public yesBets;
    mapping(uint256 => mapping(address => uint256)) public noBets;
    mapping(uint256 => mapping(address => bool)) public claimed;
    event DecisionCreated(uint256 indexed id, string question);
    event Bet(uint256 indexed id, address better, bool yes, uint256 amount);
    event Resolved(uint256 indexed id, bool outcomeYes);
    function create(string calldata question, uint256 durationHours) external {
        decisions.push(Decision(msg.sender, question, 0, 0, block.timestamp + durationHours*1 hours, Outcome.Pending, false, block.timestamp));
        emit DecisionCreated(decisions.length-1, question);
    }
    function bet(uint256 id, bool yes) external payable {
        Decision storage d = decisions[id];
        require(block.timestamp < d.endTime && d.resolved == Outcome.Pending && msg.value > 0, "Closed");
        if (yes) { d.yesPool += msg.value; yesBets[id][msg.sender] += msg.value; }
        else { d.noPool += msg.value; noBets[id][msg.sender] += msg.value; }
        emit Bet(id, msg.sender, yes, msg.value);
    }
    // the side with more capital is the "market decision". Admin then reports actual outcome to settle.
    function decision(uint256 id) public view returns (bool) { return decisions[id].yesPool >= decisions[id].noPool; }
    function resolve(uint256 id, bool outcomeYes) external {
        Decision storage d = decisions[id];
        require(msg.sender == d.admin && block.timestamp >= d.endTime && d.resolved == Outcome.Pending, "Cannot resolve");
        d.resolved = outcomeYes ? Outcome.Yes : Outcome.No; d.decisionYes = decision(id);
        emit Resolved(id, outcomeYes);
    }
    function claim(uint256 id) external {
        Decision storage d = decisions[id];
        require(d.resolved != Outcome.Pending && !claimed[id][msg.sender], "Cannot claim");
        claimed[id][msg.sender] = true;
        bool yesWon = d.resolved == Outcome.Yes;
        uint256 myBet = yesWon ? yesBets[id][msg.sender] : noBets[id][msg.sender];
        require(myBet > 0, "No winning bet");
        uint256 winPool = yesWon ? d.yesPool : d.noPool;
        uint256 losePool = yesWon ? d.noPool : d.yesPool;
        uint256 payout = myBet + (myBet * losePool / winPool);
        (bool ok,) = payable(msg.sender).call{value: payout}(""); require(ok,"f");
    }
    function getDecision(uint256 id) external view returns (Decision memory) { return decisions[id]; }
    function myBets(uint256 id, address u) external view returns (uint256 yes, uint256 no) { return (yesBets[id][u], noBets[id][u]); }
    function totalDecisions() external view returns (uint256) { return decisions.length; }
}