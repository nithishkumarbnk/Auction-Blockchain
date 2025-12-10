// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract EnglishAuction {
    address public seller;
    uint public highestBid;
    address public highestBidder;
    bool public ended;

    mapping(address => uint) public refunds;

    event BidPlaced(address indexed bidder, uint amount);
    event Withdrawn(address indexed bidder, uint amount);
    event AuctionEnded(address winner, uint amount);

    constructor() {
        seller = msg.sender;
    }

    function bid() external payable {
        require(!ended, "Auction already ended");
        require(msg.value > highestBid, "Bid not high enough");

        // NEW RULE: bidder must withdraw old refunds before bidding again
        require(refunds[msg.sender] == 0, "Withdraw your old refund before bidding again");

        // Move previous highest bid into refunds mapping
        if (highestBidder != address(0)) {
            refunds[highestBidder] += highestBid;
        }

        highestBidder = msg.sender;
        highestBid = msg.value;

        emit BidPlaced(msg.sender, msg.value);
    }

    function withdraw() external {
        uint refundAmount = refunds[msg.sender];
        require(refundAmount > 0, "No funds to withdraw");

        // Checks-effects-interactions: clear refund before transferring
        refunds[msg.sender] = 0;

        // Use call instead of transfer to forward gas and avoid future deprecation
        (bool ok, ) = payable(msg.sender).call{value: refundAmount}("");
        require(ok, "Withdraw transfer failed");

        emit Withdrawn(msg.sender, refundAmount);
    }

    function endAuction() external {
        require(msg.sender == seller, "Only seller can end auction");
        require(!ended, "Auction already ended");

        ended = true;

        // transfer highest bid to seller using call (safe modern pattern)
        if (highestBid > 0) {
            (bool ok, ) = payable(seller).call{value: highestBid}("");
            require(ok, "Transfer to seller failed");
        }

        emit AuctionEnded(highestBidder, highestBid);
    }
}
