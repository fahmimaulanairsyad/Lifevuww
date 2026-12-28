<?php
if(PHP_SAPI!=='cli'){http_response_code(403);exit;}
require __DIR__.'/../config/game.php';
if(!function_exists('game_attribute_progress')){fwrite(STDERR,"FAIL: shared ID-based attribute progress reader missing\n");exit(1);}
// Legacy labels deliberately disagree with the stable IDs, matching the reported screenshots.
$rows=[
    ['skill_id'=>1,'skill_type'=>'Wealth','progress'=>12],
    ['skill_id'=>2,'skill_type'=>'Wealth','progress'=>54],
    ['skill_id'=>3,'skill_type'=>'Physical','progress'=>4],
    ['skill_id'=>4,'skill_type'=>'Wealth','progress'=>100],
    ['skill_id'=>5,'skill_type'=>'Social','progress'=>5],
    ['skill_id'=>99,'skill_type'=>'Health','progress'=>999],
];
$want=['Intelligence'=>54,'Physical'=>4,'Wealth'=>12,'Health'=>100,'Social'=>5];
if(game_attribute_progress($rows)!==$want){fwrite(STDERR,"FAIL: progress must follow canonical skill IDs, never conflicting labels or unknown IDs\n");exit(1);}
if(game_attribute_progress([])!==['Intelligence'=>0,'Physical'=>0,'Wealth'=>0,'Health'=>0,'Social'=>0]){fwrite(STDERR,"FAIL: missing categories must read zero\n");exit(1);}
if(game_attribute_progress([['skill_id'=>4,'progress'=>-9]])['Health']!==0){fwrite(STDERR,"FAIL: negative legacy progress must not render below zero\n");exit(1);}
echo "PASS: screenshot values map by canonical ID despite duplicate/wrong labels, missing categories and unknown IDs\n";
